import React, { useEffect, useState, useRef } from 'react'
import {
  View,
  ScrollView,
  ActivityIndicator,
  Alert,
  Dimensions,
  TouchableOpacity,
  Animated,
  Platform,
  useWindowDimensions,
  StyleSheet,
} from 'react-native'
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import { useNavigation, useRoute } from '@react-navigation/native'
import { MaterialIcons } from '@expo/vector-icons'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Slider from '@react-native-community/slider'
import { DesktopLearningPlaygroundScreen } from './DesktopLearningPlaygroundScreen'

interface DanceStep {
  step_number: number
  start_timestamp: string
  end_timestamp: string
  step_name: string
  global_description: string
  description: {
    head: string
    hands: string
    shoulders: string
    torso: string
    legs: string
    bodyAngle: string
  }
  style_and_history: string
  spice_it_up: string
  connection_to_next: string | null
  technical_notes: string | null
  quality_metrics: any | null
}

interface DanceBreakdownResponse {
  success: boolean
  video_url: string
  playable_video_url: string
  title: string
  duration: number
  bpm: number | null
  difficulty_level: string
  total_steps: number
  routine_analysis: {
    bpm: number | null
    total_segments: number
    style_indicators: {
      rhythm_consistency: string
      flow_smoothness: string
      symmetry: string
    }
    difficulty_level: string
    energy_level: string
    overall_routine_characteristics: {
      tempo: string
      rhythm_consistency: string
      flow_smoothness: string
      symmetry: string
      difficulty_level: string
      energy_level: string
    }
  }
  steps: DanceStep[]
  outline_url: string
  mode: string
  error_message: string | null
}

interface StepInfo {
  stepNumber: number
  startTimestamp: string
  endTimestamp: string
  stepName: string
  description: string
  styleAndHistory: string
  spiceItUp: string
  global_description?: string
  startSeconds: number
  endSeconds: number
}

export const LearningPlaygroundScreen = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const route = useRoute()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  
  // If on web and desktop, render the desktop version
  if (Platform.OS === 'web' && isDesktop) {
    return <DesktopLearningPlaygroundScreen />
  }
  const [breakdownData, setBreakdownData] = useState<DanceBreakdownResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Video and step states
  const [currentStep, setCurrentStep] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1.0)
  const [isMirrored, setIsMirrored] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isStepExpanded, setIsStepExpanded] = useState(false)
  const [showStepList, setShowStepList] = useState(false)
  const [videoDuration, setVideoDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [videoLoading, setVideoLoading] = useState(true)
  const [isLooping, setIsLooping] = useState(false)
  const [isAutoAdvancing, setIsAutoAdvancing] = useState(false)
  const [showBottomDrawer, setShowBottomDrawer] = useState(false)
  const [showSpeedSlider, setShowSpeedSlider] = useState(false)
  const [isFullScreen, setIsFullScreen] = useState(false)
  const [loopTimeout, setLoopTimeout] = useState<NodeJS.Timeout | null>(null)
  const [loopStepIndex, setLoopStepIndex] = useState<number | null>(null)
  const [loadingTimeout, setLoadingTimeout] = useState<NodeJS.Timeout | null>(null)
  const [videoNaturalSize, setVideoNaturalSize] = useState<{ width: number; height: number } | null>(null)
  
  // Stable refs mirroring state to avoid stale closures during status updates
  const isLoopingRef = useRef<boolean>(false)
  const autoAdvancingRef = useRef<boolean>(false)
  const loopStepIndexRef = useRef<number | null>(null)
  const playbackRateRef = useRef<number>(1)
  const hasJustLoopedRef = useRef<boolean>(false)
  const currentStepRef = useRef<number>(0)

  useEffect(() => {
    isLoopingRef.current = isLooping
  }, [isLooping])

  useEffect(() => {
    autoAdvancingRef.current = isAutoAdvancing
  }, [isAutoAdvancing])

  useEffect(() => {
    loopStepIndexRef.current = loopStepIndex
  }, [loopStepIndex])

  useEffect(() => {
    playbackRateRef.current = playbackRate
  }, [playbackRate])

  useEffect(() => {
    currentStepRef.current = currentStep
  }, [currentStep])
  
  // Parsed step data
  const [stepInfo, setStepInfo] = useState<StepInfo[]>([])
  
  // Refs
  const videoRef = useRef<Video>(null)
  const slideAnim = useRef(new Animated.Value(0)).current
  const drawerAnim = useRef(new Animated.Value(0)).current

  // Get the breakdown data from route params
  useEffect(() => {
    const params = route.params as any
    if (params?.breakdownData) {
      const data = params.breakdownData
      setBreakdownData(data)
      parseSteps(data.steps)
    }
  }, [route.params])

  // Cleanup function to prevent memory leaks and stuck states
  useEffect(() => {
    return () => {
      // Clear any pending timeouts
      if (loopTimeout) {
        clearTimeout(loopTimeout)
      }
      if (loadingTimeout) {
        clearTimeout(loadingTimeout)
      }
      // Reset all states when component unmounts
      setIsAutoAdvancing(false)
      setIsPlaying(false)
      setIsLooping(false)
      setLoopStepIndex(null)
      setShowSpeedSlider(false)
      setShowStepList(false)
      setShowBottomDrawer(false)
      setIsStepExpanded(false)
    }
  }, [loopTimeout, loadingTimeout])

  // Parse timestamps to seconds and create step info
  const parseSteps = (steps: DanceStep[]) => {
    const parsedSteps: StepInfo[] = steps.map((step, index) => {
      const startSeconds = timestampToSeconds(step.start_timestamp)
      const endSeconds = timestampToSeconds(step.end_timestamp)
      
      return {
        stepNumber: step.step_number,
        startTimestamp: step.start_timestamp,
        endTimestamp: step.end_timestamp,
        stepName: step.step_name,
        description: step.global_description,
        styleAndHistory: step.style_and_history,
        spiceItUp: step.spice_it_up,
        global_description: step.global_description,
        startSeconds,
        endSeconds,
      }
    })
    
    setStepInfo(parsedSteps)
  }

  // Convert timestamp to seconds
  const timestampToSeconds = (timestamp: string): number => {
    const parts = timestamp.split(':')
    if (parts.length === 2) {
      // Format: MM:SS.mmm
      const minutes = parseInt(parts[0])
      const seconds = parseFloat(parts[1])
      return minutes * 60 + seconds
    } else if (parts.length === 1) {
      // Format: SS.mmm or SS
      return parseFloat(parts[0])
    }
    return 0
  }

  // Format seconds to MM:SS
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const handleBackPress = () => {
    navigation.goBack()
  }

  // Video control functions
  const handlePlayPause = async () => {
    try {
      if (videoRef.current && !isAutoAdvancing) {
        if (isPlaying) {
          await videoRef.current.pauseAsync()
          setIsPlaying(false)
        } else {
          // Set the current playback rate before playing
          await videoRef.current.setRateAsync(playbackRate, true)
          await videoRef.current.playAsync()
          setIsPlaying(true)
        }
      }
    } catch (error) {
      console.error('Video play/pause error:', error)
      Alert.alert('Error', 'Failed to control video playback')
    }
  }

  const handleStepSelect = async (stepIndex: number) => {
    try {
      // Prevent rapid state changes
      if (isAutoAdvancing) return
      
      setCurrentStep(stepIndex)
      const step = stepInfo[stepIndex]
      if (videoRef.current && step) {
        // Set auto-advancing flag to prevent conflicts
        setIsAutoAdvancing(true)
        
        try {
          // Pause first to prevent glitching
          await videoRef.current.pauseAsync()
          await videoRef.current.setPositionAsync(step.startSeconds * 1000) // Convert to milliseconds
          await videoRef.current.setRateAsync(playbackRate, true)
          setIsPlaying(true)
          await videoRef.current.playAsync()
        } finally {
          // Always reset the flag
          setIsAutoAdvancing(false)
        }
      }
    } catch (error) {
      console.error('Step selection error:', error)
      setIsAutoAdvancing(false) // Reset flag on error
      Alert.alert('Error', 'Failed to jump to step')
    }
  }

  const handleStepLoop = async (stepIndex: number) => {
    try {
      if (isAutoAdvancing) return // Prevent conflicts
      
      setCurrentStep(stepIndex)
      const step = stepInfo[stepIndex]
      if (videoRef.current && step) {
        // Set auto-advancing flag to prevent conflicts
        setIsAutoAdvancing(true)
        
        try {
          // Pause first to prevent glitching
          await videoRef.current.pauseAsync()
          await videoRef.current.setPositionAsync(step.startSeconds * 1000)
          await videoRef.current.setRateAsync(playbackRate, true)
          setIsPlaying(true)
          setIsLooping(true)
          await videoRef.current.playAsync()
        } finally {
          // Always reset the flag
          setIsAutoAdvancing(false)
        }
      }
    } catch (error) {
      console.error('Step loop error:', error)
      setIsAutoAdvancing(false) // Reset flag on error
      Alert.alert('Error', 'Failed to loop step')
    }
  }

  const handleSpeedChange = () => {
    setShowSpeedSlider(!showSpeedSlider)
  }

  const handleSpeedSliderChange = async (value: number) => {
    setPlaybackRate(value)
    // Apply the speed change to the video
    if (videoRef.current) {
      try {
        await videoRef.current.setRateAsync(value, true)
      } catch (error) {
        console.error('Failed to set video rate:', error)
      }
    }
  }

  const handleMirrorToggle = () => {
    setIsMirrored(!isMirrored)
  }

  const handleMuteToggle = () => {
    setIsMuted(!isMuted)
  }

  const handleStepListToggle = () => {
    setShowStepList(!showStepList)
  }

  const handleStepExpandToggle = () => {
    setIsStepExpanded(!isStepExpanded)
  }

  const handleBottomDrawerToggle = () => {
    setShowBottomDrawer(!showBottomDrawer)
  }

  const handleFullScreenToggle = () => {
    setIsFullScreen(!isFullScreen)
  }

  // Video status update handler
  const handleVideoStatusUpdate = (status: AVPlaybackStatus) => {
    try {
      if (status.isLoaded) {
        // Clear loading state once video is loaded
        if (videoLoading) {
          setVideoLoading(false)
        }
        
        setIsPlaying(status.isPlaying)
        setVideoDuration((status.durationMillis || 0) / 1000)
        setCurrentTime((status.positionMillis || 0) / 1000)
        
        // Update highlighted step based on current playback time
        if (stepInfo.length > 0) {
          // Find the step whose range contains current time
          const t = (status.positionMillis || 0) / 1000
          const idx = stepInfo.findIndex(s => t >= s.startSeconds && t < s.endSeconds)
          if (idx !== -1 && idx !== currentStepRef.current) {
            currentStepRef.current = idx
            setCurrentStep(idx)
          }
        }

        // Handle step completion for looping (ref-based, reentrancy-safe)
        if (isLoopingRef.current && loopStepIndexRef.current !== null) {
          const step = stepInfo[loopStepIndexRef.current]
          if (step && typeof status.positionMillis === 'number') {
            const posMs = status.positionMillis
            const startMs = step.startSeconds * 1000
            const endMs = step.endSeconds * 1000
            const epsilon = 120 // ms window near the end/start

            // Reset the loop gate shortly after we re-enter the step start
            if (hasJustLoopedRef.current && posMs < startMs + 2 * epsilon) {
              hasJustLoopedRef.current = false
            }

            // When at or past the end window and not just looped, jump back
            if (!hasJustLoopedRef.current && posMs >= endMs - epsilon) {
              hasJustLoopedRef.current = true
              // Atomically set position and keep playing with the same rate
              videoRef.current?.setStatusAsync({
                positionMillis: startMs,
                shouldPlay: true,
                rate: playbackRateRef.current,
                shouldCorrectPitch: true,
              }).catch((error) => {
                console.error('Loop setStatusAsync failed:', error)
                // If setStatusAsync fails, disable loop to avoid stuck state
                setIsLooping(false)
                setLoopStepIndex(null)
                hasJustLoopedRef.current = false
              })
            }
          }
        }
      } else if (status.error) {
        console.error('Video error:', status.error)
        setVideoLoading(false)
        setIsAutoAdvancing(false) // Reset flag on error
        setError('Failed to load video')
      }
    } catch (error) {
      console.error('Error in handleVideoStatusUpdate:', error)
      setVideoLoading(false)
      setIsAutoAdvancing(false)
    }
  }

  // Timeline component
  const TimelineBar = () => {
    if (videoDuration === 0) return null

    return (
      <View style={{
        height: 40,
        backgroundColor: theme.colors.background,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        paddingHorizontal: 16,
        paddingVertical: 8,
        marginBottom: 0, // No bottom margin
        width: '100%', // Ensure full width
        overflow: 'hidden', // Prevent overflow
      }}>
        {/* Progress bar */}
        <View style={{
          height: 4,
          backgroundColor: theme.colors.border,
          borderRadius: 2,
          position: 'relative',
        }}>
          {/* Current time indicator */}
          <View style={{
            position: 'absolute',
            left: 0,
            top: 0,
            height: '100%',
            width: `${(currentTime / videoDuration) * 100}%`,
            backgroundColor: theme.colors.tint,
            borderRadius: 2,
          }} />
        </View>
        
        {/* Time labels */}
        <View style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 8,
        }}>
          <Text style={{ color: theme.colors.textDim, fontSize: 12 }}>
            {formatTime(currentTime)}
          </Text>
          <Text style={{ color: theme.colors.textDim, fontSize: 12 }}>
            {formatTime(videoDuration)}
          </Text>
        </View>
      </View>
    )
  }

  const StepNavigationDots = () => {
    if (videoDuration === 0) return null

    // Calculate how many steps can fit in one row based on screen width
    const screenWidth = Dimensions.get('window').width
    const stepSize = 28 // Further reduced for better fit
    const gap = 6 // Reduced gap
    const padding = 16
    const availableWidth = screenWidth - (padding * 2)
    const stepsPerRow = Math.max(1, Math.floor(availableWidth / (stepSize + gap)))
    
    // Group steps into rows
    const rows = []
    for (let i = 0; i < stepInfo.length; i += stepsPerRow) {
      rows.push(stepInfo.slice(i, i + stepsPerRow))
    }

    return (
      <View style={{
        minHeight: 60,
        maxHeight: rows.length > 1 ? 120 : 60,
        backgroundColor: theme.colors.background,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        paddingVertical: 8,
        marginBottom: 0,
        width: '100%',
        overflow: 'hidden',
      }}>
        <ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingVertical: 4,
          }}
          style={{
            flex: 1,
          }}
          bounces={false}
        >
          {rows.map((row, rowIndex) => (
            <View
              key={rowIndex}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: gap,
                marginBottom: rowIndex < rows.length - 1 ? 8 : 0,
                paddingVertical: 2,
              }}
            >
              {row.map((step, stepIndex) => {
                const globalIndex = rowIndex * stepsPerRow + stepIndex
                const isActive = globalIndex === currentStep
                
                return (
                  <TouchableOpacity
                    key={globalIndex}
                    onPress={() => handleStepSelect(globalIndex)}
                    style={{
                      width: stepSize,
                      height: stepSize,
                      borderRadius: stepSize / 2,
                      backgroundColor: isActive ? theme.colors.tint : theme.colors.background,
                      borderWidth: 2,
                      borderColor: theme.colors.tint,
                      justifyContent: 'center',
                      alignItems: 'center',
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.2,
                      shadowRadius: 2,
                      elevation: 2,
                      flexShrink: 0,
                    }}
                  >
                    <Text style={{
                      color: isActive ? theme.colors.palette.neutral100 : theme.colors.tint,
                      fontSize: 10,
                      fontWeight: 'bold',
                    }}>
                      {globalIndex + 1}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          ))}
        </ScrollView>
      </View>
    )
  }

  if (loading) {
    return (
      <Screen preset="fixed" safeAreaEdges={["top"]}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          <Text style={{ color: theme.colors.text, marginTop: 16 }}>Loading dance breakdown...</Text>
        </View>
      </Screen>
    )
  }

  if (error) {
    return (
      <Screen preset="fixed" safeAreaEdges={["top"]}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <MaterialIcons name="error" size={64} color={theme.colors.error} />
          <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: 'bold', marginTop: 16, textAlign: 'center' }}>
            Failed to Load
          </Text>
          <Text style={{ color: theme.colors.textDim, marginTop: 8, textAlign: 'center' }}>
            {error}
          </Text>
          <TouchableOpacity 
            style={{
              backgroundColor: theme.colors.tint,
              paddingHorizontal: 24,
              paddingVertical: 12,
              borderRadius: 8,
              marginTop: 20
            }}
            onPress={handleBackPress}
          >
            <Text style={{ color: theme.colors.palette.neutral100, fontWeight: 'bold' }}>
              Go Back
            </Text>
          </TouchableOpacity>
        </View>
      </Screen>
    )
  }

  if (!breakdownData || stepInfo.length === 0) {
    return (
      <Screen preset="fixed" safeAreaEdges={["top"]}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: theme.colors.text }}>No breakdown data available</Text>
        </View>
      </Screen>
    )
  }

  const currentStepData = stepInfo[currentStep]
  const screenWidth = Dimensions.get('window').width
  const screenHeight = Dimensions.get('window').height
  
  // Calculate video dimensions with proper aspect ratio
  const getVideoDimensions = () => {
    if (isFullScreen) {
      return {
        width: screenWidth,
        height: screenHeight,
      }
    }
    
    // Reserve space for controls: header + video controls + timeline + step dots
    const headerHeight = 60 // Header height
    const videoControlsHeight = 60 // Video controls overlay
    const timelineHeight = 40 // Timeline bar
    const stepDotsHeight = 50 // Step navigation dots
    const reservedSpace = headerHeight + videoControlsHeight + timelineHeight + stepDotsHeight
    
    // Calculate available space
    const availableWidth = screenWidth
    const availableHeight = screenHeight - reservedSpace
    const minVideoHeight = screenHeight * 0.5 // Minimum 50% of screen height
    
    // If we have the video's natural size, use it to calculate proper dimensions
    if (videoNaturalSize && videoNaturalSize.width > 0 && videoNaturalSize.height > 0) {
      const videoAspectRatio = videoNaturalSize.width / videoNaturalSize.height
      
      // Calculate dimensions that fit within available space while maintaining aspect ratio
      let videoWidth = availableWidth
      let videoHeight = videoWidth / videoAspectRatio
      
      // If height is too tall, scale down based on height
      if (videoHeight > availableHeight) {
        videoHeight = availableHeight
        videoWidth = videoHeight * videoAspectRatio
      }
      
      // Ensure minimum height
      if (videoHeight < minVideoHeight) {
        videoHeight = minVideoHeight
        videoWidth = videoHeight * videoAspectRatio
      }
      
      return {
        width: videoWidth,
        height: videoHeight,
      }
    }
    
    // Fallback: use available space with reasonable defaults
    const calculatedHeight = Math.max(availableHeight, minVideoHeight)
    return {
      width: availableWidth,
      height: calculatedHeight,
    }
  }
  
  const videoDimensions = getVideoDimensions()

  return (
    <Screen preset="fixed" safeAreaEdges={["top"]}>
      <GestureHandlerRootView style={{ flex: 1, flexDirection: 'column' }}>
        {/* Header */}
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border,
          backgroundColor: theme.colors.background,
          zIndex: 100,
        }}>
          <TouchableOpacity onPress={handleBackPress} style={{ marginRight: 16 }}>
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: 'bold', flex: 1 }}>
            {breakdownData.title}
          </Text>
          <TouchableOpacity onPress={handleStepListToggle} style={{ marginLeft: 16 }}>
            <MaterialIcons 
              name={showStepList ? "list" : "view-list"} 
              size={24} 
              color={theme.colors.text} 
            />
          </TouchableOpacity>
        </View>

        {/* Main Content Area - Video + Controls */}
        <View style={{ 
          flex: 1, 
          flexDirection: 'column',
          alignItems: 'center', // Center the video container
          overflow: 'hidden', // Prevent content from overflowing
        }}>
          {/* Video Player Container */}
          <View style={{ 
            width: videoDimensions.width,
            height: videoDimensions.height,
            backgroundColor: '#000',
            position: 'relative',
            overflow: 'hidden',
            zIndex: isFullScreen ? 1000 : 1,
            alignSelf: 'center',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: 300, // Ensure minimum height for web
          }}>
          
          {/* Gradient Overlay for Step Info */}
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 80,
            zIndex: 10,
            backgroundColor: 'transparent',
          }}>
            {/* Gradient Background */}
            <View style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: '100%',
              backgroundColor: 'rgba(0,0,0,0.3)',
              borderBottomLeftRadius: 16,
              borderBottomRightRadius: 16,
            }} />
            
            {/* Step Info Content */}
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: 16,
            }}>
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}>
                <Text style={{ 
                  color: 'white', 
                  fontSize: 18, 
                  fontWeight: 'bold',
                  textShadowColor: 'rgba(0,0,0,0.8)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2,
                }}>
                  {currentStepData?.stepName}
                </Text>
                <Text style={{ 
                  color: 'rgba(255,255,255,0.8)', 
                  fontSize: 14,
                  textShadowColor: 'rgba(0,0,0,0.8)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2,
                }}>
                  {currentStepData && `${formatTime(currentStepData.startSeconds)} - ${formatTime(currentStepData.endSeconds)}`}
                </Text>
              </View>
              
              <TouchableOpacity 
                onPress={handleBottomDrawerToggle}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.3)',
                }}
                activeOpacity={0.7}
              >
                <Text style={{ 
                  color: 'white', 
                  fontSize: 12, 
                  fontWeight: '600',
                  marginRight: 4,
                  textShadowColor: 'rgba(0,0,0,0.8)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2,
                }}>
                  Details
                </Text>
                <MaterialIcons 
                  name={showBottomDrawer ? "keyboard-arrow-down" : "keyboard-arrow-up"} 
                  size={16} 
                  color="white" 
                />
              </TouchableOpacity>
            </View>
          </View>
          {videoLoading && (
            <View style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: '#000',
              zIndex: 1,
            }}>
              <ActivityIndicator size="large" color="white" />
              <Text style={{ color: 'white', marginTop: 8, fontSize: 14 }}>Loading video...</Text>
            </View>
          )}
          
          <Video
            ref={videoRef}
            source={{ uri: breakdownData.playable_video_url }}
            style={{ 
              width: '100%',
              height: '100%',
              display :"flex",
              justifyContent :"center",
              marginBottom : 100,
              alignItems :"center",
              alignSelf :"center",
              backgroundColor: '#000',
              transform: [
                { scaleX: isMirrored ? -1 : 1 },
              ],
            }}
            resizeMode={ResizeMode.CONTAIN}
            shouldPlay={false}
            isLooping={false}
            isMuted={isMuted}
            rate={playbackRate}
            // iOS Safari compatibility
            shouldCorrectPitch={true}
            onPlaybackStatusUpdate={handleVideoStatusUpdate}
            onReadyForDisplay={() => {
              console.log('Video ready for display')
              setVideoLoading(false)
            }}
            onLoad={(data: any) => {
              console.log('Video loaded with natural size:', data?.naturalSize)
              if (data?.naturalSize) {
                setVideoNaturalSize({
                  width: data.naturalSize.width,
                  height: data.naturalSize.height,
                })
              }
              setVideoLoading(false)
              if (loadingTimeout) {
                clearTimeout(loadingTimeout)
                setLoadingTimeout(null)
              }
            }}
            onLoadStart={() => {
              setVideoLoading(true)
              // Set a timeout to prevent hanging on loading
              const timeout = setTimeout(() => {
                setVideoLoading(false)
                setError('Video loading timeout')
              }, 30000) // 30 second timeout
              setLoadingTimeout(timeout)
            }}
            onError={(error) => {
              console.error('Video error:', error)
              setVideoLoading(false)
              if (loadingTimeout) {
                clearTimeout(loadingTimeout)
                setLoadingTimeout(null)
              }
              setError('Failed to load video')
            }}
            useNativeControls={false}
            progressUpdateIntervalMillis={100}
          />
          
          {/* Speed Slider Overlay */}
          {showSpeedSlider && (
            <View style={{
              position: 'absolute',
              top: 20,
              left: 20,
              right: 20,
              backgroundColor: 'rgba(0,0,0,0.9)',
              borderRadius: 12,
              padding: 16,
              zIndex: 10,
            }}>
              <View style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}>
                <Text style={{ color: 'white', fontSize: 16, fontWeight: 'bold' }}>
                  Playback Speed
                </Text>
                <TouchableOpacity onPress={() => setShowSpeedSlider(false)}>
                  <MaterialIcons name="close" size={24} color="white" />
                </TouchableOpacity>
              </View>
              
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: 8,
              }}>
                <Text style={{ color: 'white', fontSize: 12, marginRight: 8 }}>
                  0.5x
                </Text>
                <Slider
                  style={{ flex: 1, height: 40 }}
                  minimumValue={0.5}
                  maximumValue={2.0}
                  value={playbackRate}
                  onValueChange={handleSpeedSliderChange}
                  minimumTrackTintColor={theme.colors.tint}
                  maximumTrackTintColor="rgba(255,255,255,0.3)"
                  thumbTintColor={theme.colors.tint}
                />
                <Text style={{ color: 'white', fontSize: 12, marginLeft: 8 }}>
                  2.0x
                </Text>
              </View>
              
              <Text style={{ color: 'white', fontSize: 14, textAlign: 'center' }}>
                {playbackRate.toFixed(2)}x
              </Text>
            </View>
          )}
          
          {/* Video Controls Overlay */}
          <View style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: 'rgba(0,0,0,0.4)',
            padding: 4,
            flexDirection: 'row',
            justifyContent: 'space-around',
            alignItems: 'center',
          }}>
            <TouchableOpacity onPress={handlePlayPause} style={styles.controlButton}>
              <MaterialIcons 
                name={isPlaying ? "pause" : "play-arrow"} 
                size={32} 
                color="white" 
              />
              <Text style={styles.controlButtonText}>Play</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleSpeedChange} style={styles.controlButton}>
              <MaterialIcons 
                name="speed" 
                size={24} 
                color={showSpeedSlider ? theme.colors.tint : "white"} 
              />
              <Text style={styles.controlButtonText}>Speed</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleMirrorToggle} style={styles.controlButton}>
              <MaterialIcons 
                name="flip" 
                size={24} 
                color={isMirrored ? theme.colors.tint : "white"} 
              />
              <Text style={styles.controlButtonText}>Mirror</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleMuteToggle} style={styles.controlButton}>
              <MaterialIcons 
                name={isMuted ? "volume-off" : "volume-up"} 
                size={24} 
                color="white" 
              />
              <Text style={styles.controlButtonText}>Mute</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={async () => {
              const newLoopingState = !isLooping
              setIsLooping(newLoopingState)
              
              if (newLoopingState) {
                // If turning on looping, start looping the current step
                const currentStepData = stepInfo[currentStep]
                if (videoRef.current && currentStepData) {
                  try {
                    // Clear any existing timeouts first
                    if (loopTimeout) {
                      clearTimeout(loopTimeout)
                      setLoopTimeout(null)
                    }
                    
                    // Set the loop step index
                    setLoopStepIndex(currentStep)
                    
                    setIsAutoAdvancing(true)
                    await videoRef.current.pauseAsync()
                    await videoRef.current.setPositionAsync(currentStepData.startSeconds * 1000)
                    await videoRef.current.setRateAsync(playbackRate, true)
                    setIsPlaying(true)
                    await videoRef.current.playAsync()
                  } catch (error) {
                    console.error('Loop start error:', error)
                    setIsLooping(false)
                    setLoopStepIndex(null)
                  } finally {
                    setIsAutoAdvancing(false)
                  }
                }
              } else {
                // If turning off looping, clear any pending timeouts
                if (loopTimeout) {
                  clearTimeout(loopTimeout)
                  setLoopTimeout(null)
                  setIsAutoAdvancing(false)
                }
                setLoopStepIndex(null)
              }
            }} style={styles.controlButton}>
              <MaterialIcons 
                name="repeat" 
                size={24} 
                color={isLooping ? theme.colors.tint : "white"} 
              />
              <Text style={styles.controlButtonText}>Loop</Text>
            </TouchableOpacity>
          </View>
        </View>
        
        {/* Bottom Controls Section - Always Visible */}
        {!isFullScreen && (
          <View style={{
            width: '100%',
            overflow: 'hidden',
          }}>
            {/* Timeline Bar */}
            <TimelineBar />
            
            {/* Step Navigation Dots */}
            <StepNavigationDots />
          </View>
        )}
      </View>

        {/* Full Screen Overlay */}
        {isFullScreen && (
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: screenWidth,
            height: screenHeight,
            backgroundColor: '#000',
            zIndex: 999,
          }}>
            <Video
              ref={videoRef}
              source={{ uri: breakdownData.playable_video_url }}
              style={{ 
                width: '100%',
                height: '100%',
                backgroundColor: '#000',
                transform: [
                  { scaleX: isMirrored ? -1 : 1 },
                ],
              }}
              resizeMode={ResizeMode.CONTAIN}
              shouldPlay={isPlaying}
              isLooping={isLooping}
              isMuted={isMuted}
              rate={playbackRate}
              // iOS Safari compatibility
              shouldCorrectPitch={true}
              onPlaybackStatusUpdate={handleVideoStatusUpdate}
            />
            
            {/* Full Screen Controls */}
            <View style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              backgroundColor: 'rgba(0,0,0,0.8)',
              padding: 16,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <TouchableOpacity onPress={handleBackPress}>
                <MaterialIcons name="arrow-back" size={24} color="white" />
              </TouchableOpacity>
              <Text style={{ color: 'white', fontSize: 16, fontWeight: 'bold' }}>
                {breakdownData.title}
              </Text>

            </View>
            
            {/* Full Screen Bottom Controls */}
            <View style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: 'rgba(0,0,0,0.8)',
              padding: 16,
              flexDirection: 'row',
              justifyContent: 'space-around',
              alignItems: 'center',
            }}>
              <TouchableOpacity onPress={handlePlayPause}>
                <MaterialIcons 
                  name={isPlaying ? "pause" : "play-arrow"} 
                  size={32} 
                  color="white" 
                />
              </TouchableOpacity>
              
              <TouchableOpacity onPress={handleSpeedChange}>
                <MaterialIcons 
                  name="speed" 
                  size={24} 
                  color={showSpeedSlider ? theme.colors.tint : "white"} 
                />
              </TouchableOpacity>
              
              <TouchableOpacity onPress={handleMirrorToggle}>
                <MaterialIcons 
                  name="flip" 
                  size={24} 
                  color={isMirrored ? theme.colors.tint : "white"} 
                />
              </TouchableOpacity>
              
              <TouchableOpacity onPress={handleMuteToggle}>
                <MaterialIcons 
                  name={isMuted ? "volume-off" : "volume-up"} 
                  size={24} 
                  color="white" 
                />
              </TouchableOpacity>
              
              <TouchableOpacity onPress={async () => {
                const newLoopingState = !isLooping
                setIsLooping(newLoopingState)
                
                if (newLoopingState) {
                  // If turning on looping, start looping the current step
                  const currentStepData = stepInfo[currentStep]
                  if (videoRef.current && currentStepData) {
                    try {
                      // Clear any existing timeouts first
                      if (loopTimeout) {
                        clearTimeout(loopTimeout)
                        setLoopTimeout(null)
                      }
                      
                      // Set the loop step index
                      setLoopStepIndex(currentStep)
                      
                      setIsAutoAdvancing(true)
                      await videoRef.current.pauseAsync()
                      await videoRef.current.setPositionAsync(currentStepData.startSeconds * 1000)
                      await videoRef.current.setRateAsync(playbackRate, true)
                      setIsPlaying(true)
                      await videoRef.current.playAsync()
                    } catch (error) {
                      console.error('Loop start error:', error)
                      setIsLooping(false)
                      setLoopStepIndex(null)
                    } finally {
                      setIsAutoAdvancing(false)
                    }
                  }
                } else {
                  // If turning off looping, clear any pending timeouts
                  if (loopTimeout) {
                    clearTimeout(loopTimeout)
                    setLoopTimeout(null)
                    setIsAutoAdvancing(false)
                  }
                  setLoopStepIndex(null)
                }
              }}>
                <MaterialIcons 
                  name="repeat" 
                  size={24} 
                  color={isLooping ? theme.colors.tint : "white"} 
                />
              </TouchableOpacity>
            </View>
          </View>
        )}





        {/* Expanded Step Details */}
        {!isFullScreen && isStepExpanded && currentStepData && (
          <ScrollView style={{ flex: 1, paddingHorizontal: 16 }}>
            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: theme.colors.tint, fontWeight: 'bold', marginBottom: 8 }}>
                Body Instructions:
              </Text>
              <View style={{ paddingLeft: 8 }}>
                <Text style={{ color: theme.colors.text, fontSize: 12, marginBottom: 4 }}>
                  <Text style={{ fontWeight: 'bold' }}>Head:</Text> {breakdownData.steps[currentStep].description.head}
                </Text>
                <Text style={{ color: theme.colors.text, fontSize: 12, marginBottom: 4 }}>
                  <Text style={{ fontWeight: 'bold' }}>Hands:</Text> {breakdownData.steps[currentStep].description.hands}
                </Text>
                <Text style={{ color: theme.colors.text, fontSize: 12, marginBottom: 4 }}>
                  <Text style={{ fontWeight: 'bold' }}>Shoulders:</Text> {breakdownData.steps[currentStep].description.shoulders}
                </Text>
                <Text style={{ color: theme.colors.text, fontSize: 12, marginBottom: 4 }}>
                  <Text style={{ fontWeight: 'bold' }}>Torso:</Text> {breakdownData.steps[currentStep].description.torso}
                </Text>
                <Text style={{ color: theme.colors.text, fontSize: 12, marginBottom: 4 }}>
                  <Text style={{ fontWeight: 'bold' }}>Legs:</Text> {breakdownData.steps[currentStep].description.legs}
                </Text>
                <Text style={{ color: theme.colors.text, fontSize: 12, marginBottom: 4 }}>
                  <Text style={{ fontWeight: 'bold' }}>Body Angle:</Text> {breakdownData.steps[currentStep].description.bodyAngle}
                </Text>
              </View>
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: theme.colors.tint, fontWeight: 'bold', marginBottom: 4 }}>
                Style & History:
              </Text>
              <Text style={{ color: theme.colors.text, fontSize: 12 }}>
                {currentStepData.styleAndHistory}
              </Text>
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: theme.colors.tint, fontWeight: 'bold', marginBottom: 4 }}>
                Spice it up:
              </Text>
              <Text style={{ color: theme.colors.text, fontSize: 12 }}>
                {currentStepData.spiceItUp}
              </Text>
            </View>
          </ScrollView>
        )}



        {/* Bottom Drawer */}
        {showBottomDrawer && (
          <View style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: theme.colors.background,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
            maxHeight: '50%',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.25,
            shadowRadius: 4,
            elevation: 5,
            zIndex: 200,
          }}>
            {/* Drawer Header with Close Button and Glider */}
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingHorizontal: 16,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: theme.colors.border,
            }}>
              {/* Glider */}
              <View style={{
                width: 40,
                height: 4,
                backgroundColor: theme.colors.border,
                borderRadius: 2,
              }} />
              
              {/* Close Button */}
              <TouchableOpacity 
                onPress={handleBottomDrawerToggle}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: theme.colors.tint,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <MaterialIcons 
                  name="close" 
                  size={20} 
                  color="white" 
                />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={{ paddingHorizontal: 16, paddingBottom: 20 }}>
              <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: 'bold', marginBottom: 16 }}>
                {currentStepData?.stepName}
              </Text>
              
              <Text style={{ color: theme.colors.text, fontSize: 16, marginBottom: 16 }}>
                {currentStepData?.description}
              </Text>

              <View style={{ marginBottom: 16 }}>
                <Text style={{ color: theme.colors.tint, fontWeight: 'bold', marginBottom: 8 }}>
                  Body Instructions:
                </Text>
                <View style={{ paddingLeft: 8 }}>
                  <Text style={{ color: theme.colors.text, fontSize: 14, marginBottom: 4 }}>
                    <Text style={{ fontWeight: 'bold' }}>Head:</Text> {breakdownData.steps[currentStep].description.head}
                  </Text>
                  <Text style={{ color: theme.colors.text, fontSize: 14, marginBottom: 4 }}>
                    <Text style={{ fontWeight: 'bold' }}>Hands:</Text> {breakdownData.steps[currentStep].description.hands}
                  </Text>
                  <Text style={{ color: theme.colors.text, fontSize: 14, marginBottom: 4 }}>
                    <Text style={{ fontWeight: 'bold' }}>Shoulders:</Text> {breakdownData.steps[currentStep].description.shoulders}
                  </Text>
                  <Text style={{ color: theme.colors.text, fontSize: 14, marginBottom: 4 }}>
                    <Text style={{ fontWeight: 'bold' }}>Torso:</Text> {breakdownData.steps[currentStep].description.torso}
                  </Text>
                  <Text style={{ color: theme.colors.text, fontSize: 14, marginBottom: 4 }}>
                    <Text style={{ fontWeight: 'bold' }}>Legs:</Text> {breakdownData.steps[currentStep].description.legs}
                  </Text>
                  <Text style={{ color: theme.colors.text, fontSize: 14, marginBottom: 4 }}>
                    <Text style={{ fontWeight: 'bold' }}>Body Angle:</Text> {breakdownData.steps[currentStep].description.bodyAngle}
                  </Text>
                </View>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={{ color: theme.colors.tint, fontWeight: 'bold', marginBottom: 4 }}>
                  Style & History:
                </Text>
                <Text style={{ color: theme.colors.text, fontSize: 14 }}>
                  {currentStepData?.styleAndHistory}
                </Text>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={{ color: theme.colors.tint, fontWeight: 'bold', marginBottom: 4 }}>
                  Spice it up:
                </Text>
                <Text style={{ color: theme.colors.text, fontSize: 14 }}>
                  {currentStepData?.spiceItUp}
                </Text>
              </View>
            </ScrollView>
          </View>
        )}

        {/* Step List (Bottom Sheet Style) */}
        {showStepList && (
          <View style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: theme.colors.background,
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
            maxHeight: '60%',
            zIndex: 200,
          }}>
            <View style={{
              width: 40,
              height: 4,
              backgroundColor: theme.colors.border,
              borderRadius: 2,
              alignSelf: 'center',
              marginTop: 8,
              marginBottom: 16,
            }} />
            
            <ScrollView style={{ paddingHorizontal: 16 }}>
              <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: 'bold', marginBottom: 16 }}>
                All Steps ({stepInfo.length})
              </Text>
              
              {stepInfo.map((step, index) => (
                <TouchableOpacity
                  key={index}
                  onPress={() => {
                    handleStepSelect(index)
                    setShowStepList(false)
                  }}
                  style={{
                    paddingVertical: 12,
                    paddingHorizontal: 16,
                    backgroundColor: index === currentStep ? theme.colors.tint + '20' : 'transparent',
                    borderRadius: 8,
                    marginBottom: 8,
                    borderWidth: 1,
                    borderColor: index === currentStep ? theme.colors.tint : theme.colors.border,
                  }}
                >
                  <View style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}>
                    <Text style={{ 
                      color: index === currentStep ? theme.colors.tint : theme.colors.text, 
                      fontWeight: index === currentStep ? 'bold' : 'normal',
                      fontSize: 16,
                    }}>
                      {step.stepName}
                    </Text>
                    <Text style={{ color: theme.colors.textDim, fontSize: 12 }}>
                      {formatTime(step.startSeconds)} - {formatTime(step.endSeconds)}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </GestureHandlerRootView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  controlButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  controlButtonText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2,
    textAlign: 'center',
  },
})