import React, { useState, useRef, useEffect } from 'react'
import { ActivityIndicator, Platform, Text, TouchableOpacity, View, Animated, LayoutAnimation, UIManager } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true)
}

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
  onRhythmDrillPress?: () => void | Promise<void>
  rhythmDrillLoading?: boolean
  on3DPress?: () => void | Promise<void>
  is3DActive?: boolean
  is3DLoading?: boolean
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
  onRhythmDrillPress,
  rhythmDrillLoading = false,
  on3DPress,
  is3DActive = false,
  is3DLoading = false,
  theme,
}: PracticeControlsProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const expandAnim = useRef(new Animated.Value(0)).current
  const buttonsOpacity = useRef(new Animated.Value(1)).current
  
  const primaryColor = theme.colors.palette.primary500
  const accentColor = theme.colors.palette.accent500
  const BUTTON_SIZE = 48
  const BUTTON_GAP = 12
  const RAIL_BACKGROUND = 'rgba(0, 0, 0, 0.65)'
  
  // Animate expand/collapse transition
  useEffect(() => {
    // Use LayoutAnimation for smooth layout transitions
    LayoutAnimation.configureNext({
      duration: 300,
      create: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.opacity,
      },
      update: {
        type: LayoutAnimation.Types.easeInEaseOut,
        property: LayoutAnimation.Properties.scaleXY,
      },
    })
    
    // Animate arrow rotation
    Animated.timing(expandAnim, {
      toValue: isExpanded ? 1 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start()
  }, [isExpanded])
  
  // Base button style for icon-only buttons
  const baseButtonStyle = {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: RAIL_BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: BUTTON_GAP,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  } as const
  
  // Expanded button style with label
  const expandedButtonStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: RAIL_BACKGROUND,
    marginBottom: BUTTON_GAP,
    minWidth: 140,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  }
  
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

  // Render button with icon only (collapsed state)
  const renderIconButton = (
    iconName: string,
    onPress: () => void,
    isActive: boolean = false,
    iconSize: number = 24
  ) => (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={baseButtonStyle}
    >
      <MaterialIcons
        name={iconName as any}
        size={iconSize}
        color={isActive ? theme.colors.tint : 'rgba(255,255,255,0.9)'}
      />
    </TouchableOpacity>
  )

  // Render button with icon and label (expanded state)
  const renderExpandedButton = (
    iconName: string,
    label: string,
    onPress: () => void,
    isActive: boolean = false,
    iconSize: number = 20,
    customContent?: React.ReactNode
  ) => (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={expandedButtonStyle}
    >
      <MaterialIcons
        name={iconName as any}
        size={iconSize}
        color={isActive ? theme.colors.tint : 'rgba(255,255,255,0.9)'}
        style={{ marginRight: 10 }}
      />
      {customContent || (
        <Text
          style={{
            color: isActive ? theme.colors.tint : 'rgba(255,255,255,0.9)',
            fontSize: 13,
            fontWeight: '600',
            flex: 1,
          }}
        >
          {label}
        </Text>
      )}
    </TouchableOpacity>
  )

  // Essential buttons shown in collapsed state (Sound, Trim, Mirror, 3D)
  const essentialButtons = [
    {
      icon: muted ? 'volume-off' : 'volume-up',
      label: muted ? 'Unmute' : 'Mute',
      onPress: onToggleMute,
      isActive: !muted,
    },
    {
      icon: 'content-cut',
      label: 'Trim',
      onPress: onToggleTrimMode,
      isActive: showTrimMode,
    },
    {
      icon: 'flip',
      label: 'Mirror',
      onPress: onToggleMirror,
      isActive: isMirrored,
    },
    {
      icon: 'view-in-ar',
      label: is3DActive ? '3D ON' : '3D',
      onPress: on3DPress || (() => {}),
      isActive: is3DActive,
      disabled: !on3DPress || is3DLoading,
      isLoading: is3DLoading,
    },
  ]

  // All buttons shown in expanded state
  const allButtons = [
    {
      icon: muted ? 'volume-off' : 'volume-up',
      label: muted ? 'Unmute' : 'Mute',
      onPress: onToggleMute,
      isActive: !muted,
    },
    {
      icon: 'content-cut',
      label: 'Trim',
      onPress: onToggleTrimMode,
      isActive: showTrimMode,
    },
    // Speed button commented out - now shown in bottom button row
    // {
    //   icon: 'timer',
    //   label: 'Speed',
    //   onPress: onToggleSpeedModal,
    //   isActive: playbackSpeed !== 1.0,
    //   customContent: (
    //     <Text
    //       style={{
    //         color: playbackSpeed !== 1.0 ? theme.colors.tint : 'rgba(255,255,255,0.9)',
    //         fontSize: 13,
    //         fontWeight: '600',
    //         flex: 1,
    //       }}
    //     >
    //       Speed {playbackSpeed}x
    //     </Text>
    //   ),
    // },
    {
      icon: 'flip',
      label: 'Mirror',
      onPress: onToggleMirror,
      isActive: isMirrored,
    },
    {
      icon: 'videocam',
      label: 'Record',
      onPress: onRecordPress || (() => {}),
      isActive: false,
      disabled: !onRecordPress,
    },
    {
      icon: 'music-note',
      label: 'Rhythm Drill',
      onPress: onRhythmDrillPress || (() => {}),
      isActive: false,
      disabled: !onRhythmDrillPress || rhythmDrillLoading,
      isLoading: rhythmDrillLoading,
    },
    {
      icon: 'view-in-ar',
      label: is3DActive ? '3D ON' : '3D Avatar',
      onPress: on3DPress || (() => {}),
      isActive: is3DActive,
      disabled: !on3DPress || is3DLoading,
      isLoading: is3DLoading,
    },
  ]

  return (
    <View style={{ 
      position: 'absolute', 
      right: 16, 
      top: 100, // Top-aligned instead of bottom
      alignItems: 'flex-end', 
      zIndex: 10,
      elevation: Platform.OS === 'android' ? 10 : 0,
    }}>
      <Animated.View
        style={{
          opacity: buttonsOpacity,
        }}
      >
        {/* Render buttons based on expanded state */}
        {isExpanded ? (
          // Expanded state: Show all buttons with labels
          <>
            {allButtons.map((button, index) => {
            if (button.customContent) {
              return (
                <TouchableOpacity
                  key={index}
                  onPress={button.onPress}
                  activeOpacity={0.8}
                  disabled={button.disabled}
                  style={expandedButtonStyle}
                >
                  <MaterialIcons
                    name={button.icon as any}
                    size={20}
                    color={button.isActive ? theme.colors.tint : 'rgba(255,255,255,0.9)'}
                    style={{ marginRight: 10 }}
                  />
                  {button.customContent}
                </TouchableOpacity>
              )
            }
            // Special handling for loading state (Rhythm Drill)
            if ('isLoading' in button && button.isLoading) {
              return (
                <TouchableOpacity
                  key={index}
                  onPress={button.onPress}
                  activeOpacity={0.8}
                  disabled={button.disabled}
                  style={expandedButtonStyle}
                >
                  <ActivityIndicator size="small" color={theme.colors.tint} style={{ marginRight: 10 }} />
                  <Text
                    style={{
                      color: 'rgba(255,255,255,0.9)',
                      fontSize: 13,
                      fontWeight: '600',
                      flex: 1,
                    }}
                  >
                    {button.label}
                  </Text>
                </TouchableOpacity>
              )
            }
            return (
              <React.Fragment key={index}>
                {renderExpandedButton(
                  button.icon,
                  button.label,
                  button.onPress,
                  button.isActive,
                  20
                )}
              </React.Fragment>
            )
          })}
        </>
      ) : (
        // Collapsed state: Show only essential buttons (Sound, Trim, Mirror, 3D)
        <>
          {essentialButtons.map((button, index) => {
            if ('isLoading' in button && button.isLoading) {
              return (
                <TouchableOpacity
                  key={index}
                  onPress={button.onPress}
                  activeOpacity={0.8}
                  disabled={button.disabled}
                  style={baseButtonStyle}
                >
                  <ActivityIndicator size="small" color={theme.colors.tint} />
                </TouchableOpacity>
              )
            }
            return (
              <React.Fragment key={index}>
                {renderIconButton(button.icon, button.onPress, button.isActive)}
              </React.Fragment>
            )
          })}
        </>
        )}

        {/* Toggle arrow button at the bottom */}
        <TouchableOpacity
          onPress={() => setIsExpanded(!isExpanded)}
          activeOpacity={0.8}
          style={{
            ...baseButtonStyle,
            marginBottom: 0,
            marginTop: isExpanded ? 0 : BUTTON_GAP,
          }}
        >
          <Animated.View
            style={{
              transform: [{
                rotate: expandAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '180deg'],
                }),
              }],
            }}
          >
            <MaterialIcons
              name={isExpanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
              size={24}
              color="rgba(255,255,255,0.9)"
            />
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  )
}

