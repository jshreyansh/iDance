import React, { useEffect, useState, useRef } from 'react'
import { View, StyleSheet, Dimensions, TouchableOpacity, ActivityIndicator, Modal, ScrollView, Animated, Platform, TextInput } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import Video from 'react-native-video'
import Slider from '@react-native-community/slider'
import { PanGestureHandler, State, GestureHandlerRootView } from 'react-native-gesture-handler'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Screen } from '@/components/Screen'
import { Header } from '@/components/Header'
import { Text } from '@/components/Text'
import { VoiceButton } from '@/components/VoiceButton'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'

interface DanceBreakdownResponse {
  success: boolean
  video_url: string
  playable_video_url: string
  title: string
  duration: number
  bpm: number | null
  steps: any[]
}

export function AppLearningPlaygroundScreen() {
  const navigation = useNavigation()
  const route = useRoute()
  const { theme } = useAppTheme()
  const videoRef = useRef<any>(null)
  
  const [breakdownData, setBreakdownData] = useState<DanceBreakdownResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [videoSourceIndex, setVideoSourceIndex] = useState(0)
  const [paused, setPaused] = useState(true)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1.0)
  const [muted, setMuted] = useState(false)
  const [showStepsModal, setShowStepsModal] = useState(false)
  const [modalHeight, setModalHeight] = useState(0.5) // 50% of screen height initially
  const [playbackRate, setPlaybackRate] = useState(1.0)
  const [isMirrored, setIsMirrored] = useState(false)
  const [showControlsModal, setShowControlsModal] = useState(false)
  
  // Loop state management
  const [isLooping, setIsLooping] = useState(false)
  const [currentLoopStep, setCurrentLoopStep] = useState<any>(null)
  const [loopStartTime, setLoopStartTime] = useState(0)
  const [loopEndTime, setLoopEndTime] = useState(0)
  
  // Current step tracking
  const [currentPlayingStep, setCurrentPlayingStep] = useState<any>(null)
  
  // Advanced loop settings
  const [showLoopSettingsModal, setShowLoopSettingsModal] = useState(false)
  const [loopMode, setLoopMode] = useState<'simple' | 'custom' | 'steps'>('simple')
  const [customStartTime, setCustomStartTime] = useState('')
  const [customEndTime, setCustomEndTime] = useState('')
  const [selectedSteps, setSelectedSteps] = useState<number[]>([])
  const [isAdvancedLooping, setIsAdvancedLooping] = useState(false)
  
  // Animation for modal
  const translateY = useRef(new Animated.Value(0)).current
  
  // Animation refs for button press effects
  const loopButtonScale = useRef(new Animated.Value(1)).current
  const settingsButtonScale = useRef(new Animated.Value(1)).current
  const mirrorButtonScale = useRef(new Animated.Value(1)).current
  const speedButtonScale = useRef(new Animated.Value(1)).current
  const stopLoopButtonScale = useRef(new Animated.Value(1)).current
  const soundButtonScale = useRef(new Animated.Value(1)).current

  // Button press animation functions
  const animateButtonPress = (scaleRef: Animated.Value) => {
    Animated.sequence([
      Animated.timing(scaleRef, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scaleRef, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start()
  }
  const panGestureRef = useRef<PanGestureHandler>(null)
  const screenHeight = Dimensions.get('window').height
  
  // Performance optimization refs
  const seekTimeout = useRef<NodeJS.Timeout | null>(null)
  const lastSeekTime = useRef<number>(0)

  // Get the breakdown data from route params
  useEffect(() => {
    const params = route.params as any
    if (params?.breakdownData) {
      const data = params.breakdownData
      setBreakdownData(data)
    }
  }, [route.params])

  // Load persisted settings
  useEffect(() => {
    loadPersistedSettings()
  }, [])

  // Save settings when they change
  useEffect(() => {
    savePersistedSettings()
  }, [playbackRate, isMirrored])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Clear any pending seeks
      if (seekTimeout.current) {
        clearTimeout(seekTimeout.current)
      }
      
      // Pause video
      if (videoRef.current) {
        videoRef.current.pause()
      }
    }
  }, [])

  const loadPersistedSettings = async () => {
    try {
      const savedRate = await AsyncStorage.getItem('video_playback_rate')
      const savedMirror = await AsyncStorage.getItem('video_mirrored')
      
      if (savedRate) {
        setPlaybackRate(parseFloat(savedRate))
      }
      if (savedMirror) {
        setIsMirrored(savedMirror === 'true')
      }
    } catch (error) {
      console.error('Error loading persisted settings:', error)
    }
  }

  const savePersistedSettings = async () => {
    try {
      await AsyncStorage.setItem('video_playback_rate', playbackRate.toString())
      await AsyncStorage.setItem('video_mirrored', isMirrored.toString())
    } catch (error) {
      console.error('Error saving persisted settings:', error)
    }
  }

  // Video control functions
  const togglePlayPause = () => {
    setPaused(!paused)
  }

  const toggleMute = () => {
    setMuted(!muted)
  }

  // Enhanced video load handler with precise seeking capability
  const onLoad = (data: any) => {
    console.log('🎬 Video loaded successfully:', {
      duration: data.duration,
      naturalSize: data.naturalSize,
      canPlayFastForward: data.canPlayFastForward,
      canPlaySlowForward: data.canPlaySlowForward,
      videoUrl: breakdownData?.playable_video_url,
      platform: Platform.OS
    })
    setDuration(data.duration)
    setLoading(false)
    setError(null)
  }

  // Get available video sources (try multiple URLs)
  const getVideoSources = () => {
    if (!breakdownData) return []
    
    const sources = []
    
    // Primary source
    if (breakdownData.playable_video_url) {
      sources.push(breakdownData.playable_video_url)
    }
    
    // Fallback source
    if (breakdownData.video_url && breakdownData.video_url !== breakdownData.playable_video_url) {
      sources.push(breakdownData.video_url)
    }
    
    return sources
  }

  // Validate video URL
  const getVideoSource = () => {
    const sources = getVideoSources()
    
    if (sources.length === 0) {
      console.error('❌ No video URLs available')
      return { uri: '' }
    }

    const currentSource = sources[videoSourceIndex] || sources[0]
    
    // Check if URL is valid
    try {
      const url = new URL(currentSource)
      
      
      // Additional checks for common issues
      if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        console.warn('⚠️ Non-HTTP(S) protocol detected:', url.protocol)
      }
      
      return { uri: currentSource }
    } catch (error) {
      console.error('❌ Invalid video URL:', currentSource, error)
      return { uri: '' }
    }
  }

  // Enhanced progress handler with performance optimization and looping
  const onProgress = (data: any) => {
    const { currentTime } = data
    
    // Always update current time for now (will optimize later)
    setCurrentTime(currentTime)
    
    // Track current playing step
    const currentStep = findCurrentStep(currentTime)
    if (currentStep && currentStep !== currentPlayingStep) {
      setCurrentPlayingStep(currentStep)
    } else if (!currentStep && currentPlayingStep) {
      setCurrentPlayingStep(null)
    }
    
    // Handle looping logic (both simple and advanced)
    if ((isLooping || isAdvancedLooping) && loopEndTime > 0 && currentTime >= loopEndTime) {
      console.log(`🔄 Loop: Reached end time ${loopEndTime}s, seeking back to ${loopStartTime}s`)
      seekToTimestamp(loopStartTime, 0)
    }
  }


  // Enhanced buffer handler
  const onBuffer = (data: any) => {
    console.log('📊 Buffer status:', data.isBuffering ? 'Buffering...' : 'Buffered')
    setLoading(data.isBuffering)
  }

  // Enhanced load start handler
  const onLoadStart = () => {
    console.log('🔄 Video loading started...')
    setLoading(true)
    setError(null)
  }

  // Enhanced video end handler - auto restart from beginning
  const onEnd = () => {
    console.log('🏁 Video playback ended - restarting from beginning')
    setPaused(true)
    setCurrentTime(duration)
    
    // Auto restart video from beginning after a short delay
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.seek(0)
        setCurrentTime(0)
        setPaused(false) // Auto-play from beginning
        console.log('🔄 Video restarted from beginning')
      }
    }, 500) // 500ms delay before restart
  }

  // Enhanced error handler with better logging and fallback
  const onError = (error: any) => {
    const sources = getVideoSources()
    const currentSource = sources[videoSourceIndex] || sources[0]
    
    console.error('🎬 Video Error Details:', {
      error: error.error,
      errorString: error.errorString,
      errorCode: error.errorCode,
      currentVideoUrl: currentSource,
      videoSourceIndex: videoSourceIndex,
      totalSources: sources.length,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Native',
      platform: Platform.OS,
      fullError: error
    })
    
    // Try next video source if available
    if (videoSourceIndex < sources.length - 1) {
      console.log(`🔄 Trying next video source (${videoSourceIndex + 2}/${sources.length})`)
      setVideoSourceIndex(videoSourceIndex + 1)
      setError(null) // Clear error to try next source
      return
    }
    
    // All sources failed, show error
    let errorMessage = 'Video load error: '
    if (error.errorString) {
      errorMessage += error.errorString
    } else if (error.error) {
      errorMessage += error.error
    } else {
      errorMessage += 'Unknown error'
    }
    
    // Add specific guidance for common issues
    if (errorMessage.includes('permission') || errorMessage.includes('access')) {
      errorMessage += '\n\nPossible solutions:\n1. Check if video URL is accessible\n2. Verify CORS settings on S3\n3. Try refreshing the app'
    }
    
    setError(errorMessage)
    setLoading(false)
  }

  // Utility function to parse time string (MM:SS.mmm) to seconds
  const parseTimeString = (timeString: string): number => {
    if (typeof timeString === 'number') {
      return timeString
    }
    
    // Handle format like "00:04.556" or "4.556"
    if (timeString.includes(':')) {
      const [minutes, seconds] = timeString.split(':')
      return parseFloat(minutes) * 60 + parseFloat(seconds)
    }
    
    return parseFloat(timeString)
  }

  // Utility function for time formatting
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    const milliseconds = Math.floor((seconds % 1) * 1000)
    
    // For times less than 1 minute, show seconds with milliseconds
    if (mins === 0) {
      return `${secs}.${milliseconds.toString().padStart(3, '0')}s`
    }
    
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // High-precision seeking with tolerance and debouncing
  const seekToTimestamp = (timestamp: number, tolerance: number = 0) => {
    if (!videoRef.current) {
      console.warn('⚠️ Video ref not available for seeking')
      return
    }

    // Debounce rapid seek operations
    if (seekTimeout.current) {
      clearTimeout(seekTimeout.current)
    }

    seekTimeout.current = setTimeout(() => {
      try {
        console.log(`🎯 Seeking to: ${timestamp}s (tolerance: ${tolerance}ms)`)
        
        // iOS: Use tolerance for precise seeking
        if (Platform.OS === 'ios') {
          videoRef.current.seek(timestamp, tolerance)
        } else {
          videoRef.current.seek(timestamp)
        }
        
        setCurrentTime(timestamp)
        lastSeekTime.current = Date.now()
        
        console.log(`✅ Seek completed to: ${timestamp}s`)
      } catch (error) {
        console.error('❌ Seek failed:', error)
        setError('Failed to seek to timestamp')
      }
    }, 10) // 10ms debounce
  }

  // Enhanced seek handler for slider
  const onSeek = (value: number) => {
    seekToTimestamp(value, 0) // Exact seeking for user interaction
  }

  // Find current step based on current time
  const findCurrentStep = (currentTime: number) => {
    if (!breakdownData?.steps) return null
    
    return breakdownData.steps.find(step => {
      const startTime = parseTimeString(step.start_timestamp)
      const endTime = parseTimeString(step.end_timestamp)
      return currentTime >= startTime && currentTime <= endTime
    })
  }

  // Seek to specific step
  const seekToStep = (step: any) => {
    // Debug: Log the step data structure
    console.log('🔍 Step data:', {
      step_number: step.step_number,
      start_timestamp: step.start_timestamp,
      end_timestamp: step.end_timestamp,
      start_type: typeof step.start_timestamp,
      end_type: typeof step.end_timestamp
    })
    
    // Parse timestamp string to seconds
    const startTime = parseTimeString(step.start_timestamp)
    const endTime = parseTimeString(step.end_timestamp)
    console.log(`🎯 Seeking to step ${step.step_number}: ${startTime}s (parsed from "${step.start_timestamp}")`)
    seekToTimestamp(startTime, 0)
    
    // Set up looping for this step
    setIsLooping(true)
    setCurrentLoopStep(step)
    setLoopStartTime(startTime)
    setLoopEndTime(endTime)
    
    // Auto-play after seeking to step (with small delay to ensure seek completes)
    setTimeout(() => {
      setPaused(false)
      console.log(`▶️ Auto-playing and looping step ${step.step_number}: ${startTime}s - ${endTime}s`)
    }, 100) // 100ms delay to ensure seek completes
  }

  const onSeekStart = () => {
    // Optional: Pause video while seeking for better UX
    // setPaused(true)
  }

  // Loop control functions
  const toggleLoop = () => {
    if (isLooping) {
      // Stop looping
      setIsLooping(false)
      setCurrentLoopStep(null)
      setLoopStartTime(0)
      setLoopEndTime(0)
      console.log('🔄 Loop disabled')
    } else {
      // Start looping current step
      const currentStep = findCurrentStep(currentTime)
      if (currentStep) {
        const startTime = parseTimeString(currentStep.start_timestamp)
        const endTime = parseTimeString(currentStep.end_timestamp)
        
        setIsLooping(true)
        setCurrentLoopStep(currentStep)
        setLoopStartTime(startTime)
        setLoopEndTime(endTime)
        
        console.log(`🔄 Loop enabled for Step ${currentStep.step_number}: ${startTime}s - ${endTime}s`)
      } else {
        console.log('⚠️ No current step found to loop')
      }
    }
  }

  const stopLoop = () => {
    setIsLooping(false)
    setCurrentLoopStep(null)
    setLoopStartTime(0)
    setLoopEndTime(0)
    console.log('🔄 Loop stopped')
  }

  // Advanced loop functions
  const startAdvancedLoop = () => {
    if (loopMode === 'custom') {
      const startTime = parseTimeString(customStartTime)
      const endTime = parseTimeString(customEndTime)
      
      if (startTime >= endTime) {
        console.log('⚠️ Start time must be less than end time')
        return
      }
      
      setIsAdvancedLooping(true)
      setLoopStartTime(startTime)
      setLoopEndTime(endTime)
      setCurrentLoopStep(null)
      setIsLooping(false)
      
      // Close modal and seek to start time
      setShowLoopSettingsModal(false)
      setTimeout(() => {
        seekToTimestamp(startTime, 0)
        setPaused(false)
        console.log(`🔄 Advanced custom loop started: ${startTime}s - ${endTime}s`)
      }, 100)
      
    } else if (loopMode === 'steps') {
      if (selectedSteps.length === 0) {
        console.log('⚠️ No steps selected')
        return
      }
      
      // Validate consecutive steps
      const sortedSteps = [...selectedSteps].sort((a, b) => a - b)
      for (let i = 1; i < sortedSteps.length; i++) {
        if (sortedSteps[i] !== sortedSteps[i-1] + 1) {
          console.log('⚠️ Steps must be consecutive')
          return
        }
      }
      
      const firstStep = breakdownData?.steps.find(s => s.step_number === sortedSteps[0])
      const lastStep = breakdownData?.steps.find(s => s.step_number === sortedSteps[sortedSteps.length - 1])
      
      if (firstStep && lastStep) {
        const startTime = parseTimeString(firstStep.start_timestamp)
        const endTime = parseTimeString(lastStep.end_timestamp)
        
        setIsAdvancedLooping(true)
        setLoopStartTime(startTime)
        setLoopEndTime(endTime)
        setCurrentLoopStep(null)
        setIsLooping(false)
        
        // Close modal and seek to start time
        setShowLoopSettingsModal(false)
        setTimeout(() => {
          seekToTimestamp(startTime, 0)
          setPaused(false)
          console.log(`🔄 Advanced step loop started: Steps ${sortedSteps.join(', ')} (${startTime}s - ${endTime}s)`)
        }, 100)
      }
    }
  }

  const stopAdvancedLoop = () => {
    setIsAdvancedLooping(false)
    setLoopStartTime(0)
    setLoopEndTime(0)
    setSelectedSteps([])
    setCustomStartTime('')
    setCustomEndTime('')
    console.log('🔄 Advanced loop stopped')
  }

  // Stop all loops (both simple and advanced)
  const stopAllLoops = () => {
    setIsLooping(false)
    setIsAdvancedLooping(false)
    setCurrentLoopStep(null)
    setLoopStartTime(0)
    setLoopEndTime(0)
    setSelectedSteps([])
    setCustomStartTime('')
    setCustomEndTime('')
    console.log('🛑 All loops stopped')
  }

  const toggleStepSelection = (stepNumber: number) => {
    if (selectedSteps.includes(stepNumber)) {
      setSelectedSteps(selectedSteps.filter(s => s !== stepNumber))
    } else {
      const newSelection = [...selectedSteps, stepNumber].sort((a, b) => a - b)
      
      // Check if adding this step would make it non-consecutive
      for (let i = 1; i < newSelection.length; i++) {
        if (newSelection[i] !== newSelection[i-1] + 1) {
          console.log('⚠️ Cannot select non-consecutive steps')
          return
        }
      }
      
      setSelectedSteps(newSelection)
    }
  }

  const onSeekComplete = (value: number) => {
    onSeek(value)
    // Optional: Resume video after seeking
    // setPaused(false)
  }

  // Modal control functions
  const openStepsModal = () => {
    setShowStepsModal(true)
    setModalHeight(0.5) // Reset to 50% when opening
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
    }).start()
  }

  const closeStepsModal = () => {
    Animated.timing(translateY, {
      toValue: screenHeight * modalHeight,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      setShowStepsModal(false)
    })
  }

  const onPanGestureEvent = Animated.event(
    [{ nativeEvent: { translationY: translateY } }],
    { useNativeDriver: true }
  )

  const onPanHandlerStateChange = (event: any) => {
    if (event.nativeEvent.state === State.END) {
      const { translationY, velocityY } = event.nativeEvent
      
      // Calculate new height based on gesture
      const newHeight = Math.max(0.3, Math.min(0.9, modalHeight - (translationY / screenHeight)))
      
      if (translationY > 100 || velocityY > 500) {
        closeStepsModal()
      } else if (translationY < -50 && velocityY < -500) {
        // Expand to full height
        setModalHeight(0.9)
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
        }).start()
      } else {
        // Set new height and animate to position
        setModalHeight(newHeight)
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
        }).start()
      }
    }
  }

  // Enhanced seekToStep function (already defined above)
  const handleStepSelection = (step: any) => {
    console.log(`🎬 Step ${step.step_number} selected - will play and loop automatically`)
    seekToStep(step)
    closeStepsModal()
  }

  // Speed and mirroring control functions
  const changePlaybackRate = (rate: number) => {
    setPlaybackRate(rate)
    
    // Auto-close modal after a short delay to show the selection
    setTimeout(() => {
      setShowControlsModal(false)
      console.log(`⚡ Speed changed to ${rate}x`)
    }, 300)
  }

  const toggleMirror = () => {
    setIsMirrored(!isMirrored)
  }

  const openControlsModal = () => {
    setShowControlsModal(true)
  }

  const closeControlsModal = () => {
    setShowControlsModal(false)
  }

  const speedOptions = [0.3, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0]

  if (!breakdownData) {
    return (
      <Screen preset="fixed" safeAreaEdges={[]} contentContainerStyle={$container}>
        <Header 
          title="Dance Video Analysis"
          leftIcon="back" 
          onLeftPress={() => navigation.goBack()} 
        />
        <View style={$contentContainer}>
          <Text style={$noDataText}>No breakdown data available</Text>
        </View>
      </Screen>
    )
  }

  return (
    <Screen preset="fixed" safeAreaEdges={[]} contentContainerStyle={$container}>
      <Header 
        title={`Dance Breakdown (${breakdownData.steps?.length || 0} Steps)`}
        leftIcon="back" 
        onLeftPress={() => navigation.goBack()} 
      />
      <View style={$contentContainer}>
        <View style={$videoContainer}>
          {loading && (
            <View style={$loadingContainer}>
              <ActivityIndicator size="large" color={theme.colors.tint} />
            </View>
          )}
          
          {error && (
            <View style={$errorContainer}>
              <Text style={$errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity 
            style={$videoContainer}
            activeOpacity={1}
            onPress={togglePlayPause}
          >
            <Video
              ref={videoRef}
              source={getVideoSource()}
              style={[
                $video,
                isMirrored && { transform: [{ scaleX: -1 }] }
              ]}
              paused={paused}
              volume={muted ? 0 : volume}
              muted={muted}
              rate={playbackRate}
              resizeMode="contain"
              
              // Enhanced event handlers
              onLoad={onLoad}
              onProgress={onProgress}
              onError={onError}
              onLoadStart={onLoadStart}
              onBuffer={onBuffer}
              onEnd={onEnd}
              
              // Performance optimizations
              progressUpdateInterval={50} // 50ms for precision
              bufferConfig={{
                minBufferMs: 1000,
                maxBufferMs: 5000,
                bufferForPlaybackMs: 1000,
                bufferForPlaybackAfterRebufferMs: 2000
              }}
              
              // Playback settings
              repeat={false}
              playInBackground={false}
              playWhenInactive={false}
              ignoreSilentSwitch="ignore"
              mixWithOthers="mix"
            />
          </TouchableOpacity>

          {/* Right-Side Floating Control Panel */}
          <View style={$rightControlPanel(theme)}>
            {/* Loop Current Step */}
            <View style={$controlItem}>
              <Animated.View style={{ transform: [{ scale: loopButtonScale }] }}>
                <TouchableOpacity 
                  style={[
                    $floatingControlButton(theme),
                    (isLooping || isAdvancedLooping) && $floatingControlButtonActive(theme),
                    isAdvancedLooping && $floatingControlButtonDisabled(theme)
                  ]} 
                  onPress={() => {
                    animateButtonPress(loopButtonScale)
                    toggleLoop()
                  }}
                  disabled={isAdvancedLooping}
                >
                  <MaterialIcons 
                    name="repeat" 
                    size={24} 
                    color={
                      isAdvancedLooping 
                        ? theme.colors.textDim 
                        : (isLooping ? theme.colors.palette.primary500 : 'white')
                    } 
                  />
                </TouchableOpacity>
              </Animated.View>
              <Text style={[
                $controlLabel(theme),
                (isLooping || isAdvancedLooping) && $controlLabelActive(theme)
              ]}>
                Loop
              </Text>
            </View>

            {/* Loop Settings */}
            <View style={$controlItem}>
              <Animated.View style={{ transform: [{ scale: settingsButtonScale }] }}>
                <TouchableOpacity 
                  style={$floatingControlButton(theme)} 
                  onPress={() => {
                    animateButtonPress(settingsButtonScale)
                    setShowLoopSettingsModal(true)
                  }}
                >
                  <MaterialIcons 
                    name="settings" 
                    size={24} 
                    color="white" 
                  />
                </TouchableOpacity>
              </Animated.View>
              <Text style={$controlLabel(theme)}>Loop Settings</Text>
            </View>

            {/* Stop Loop Button - Only show when loop is active */}
            {(isLooping || isAdvancedLooping) && (
              <View style={$controlItem}>
                <Animated.View style={{ transform: [{ scale: stopLoopButtonScale }] }}>
                  <TouchableOpacity 
                    style={$stopLoopButton(theme)} 
                    onPress={() => {
                      animateButtonPress(stopLoopButtonScale)
                      stopAllLoops()
                    }}
                  >
                    <MaterialIcons 
                      name="stop" 
                      size={24} 
                      color="white" 
                    />
                  </TouchableOpacity>
                </Animated.View>
                <Text style={$stopLoopLabel(theme)}>Stop Loop</Text>
              </View>
            )}

            {/* Mirror Toggle */}
            <View style={$controlItem}>
              <Animated.View style={{ transform: [{ scale: mirrorButtonScale }] }}>
                <TouchableOpacity 
                  style={[
                    $floatingControlButton(theme),
                    isMirrored && $floatingControlButtonActive(theme)
                  ]} 
                  onPress={() => {
                    animateButtonPress(mirrorButtonScale)
                    toggleMirror()
                  }}
                >
                  <MaterialIcons 
                    name="flip" 
                    size={24} 
                    color={isMirrored ? theme.colors.palette.primary500 : 'white'} 
                  />
                </TouchableOpacity>
              </Animated.View>
              <Text style={[
                $controlLabel(theme),
                isMirrored && $controlLabelActive(theme)
              ]}>
                Mirror
              </Text>
            </View>

            {/* Speed Control */}
            <View style={$controlItem}>
              <Animated.View style={{ transform: [{ scale: speedButtonScale }] }}>
                <TouchableOpacity 
                  style={$speedControlButton(theme)} 
                  onPress={() => {
                    animateButtonPress(speedButtonScale)
                    setShowControlsModal(true)
                  }}
                >
                  <MaterialIcons 
                    name="speed" 
                    size={20} 
                    color="white" 
                  />
                  <Text style={$speedIndicatorText}>{(playbackRate).toFixed(1)}x</Text>
                </TouchableOpacity>
              </Animated.View>
              <Text style={$controlLabel(theme)}>Speed</Text>
            </View>

            {/* Sound/Mute Control */}
            <View style={$controlItem}>
              <Animated.View style={{ transform: [{ scale: soundButtonScale }] }}>
                <TouchableOpacity 
                  style={[
                    $floatingControlButton(theme),
                    muted && $floatingControlButtonActive(theme)
                  ]} 
                  onPress={() => {
                    animateButtonPress(soundButtonScale)
                    toggleMute()
                  }}
                >
                  <MaterialIcons 
                    name={muted ? "volume-off" : "volume-up"} 
                    size={24} 
                    color={muted ? theme.colors.palette.primary500 : "white"} 
                  />
                </TouchableOpacity>
              </Animated.View>
              <Text style={[
                $controlLabel(theme),
                muted && $controlLabelActive(theme)
              ]}>
                {muted ? "Muted" : "Sound"}
              </Text>
            </View>
          </View>

          {/* Current Step Indicator */}
          {currentPlayingStep && !(isLooping || isAdvancedLooping) && (
            <View style={$currentStepIndicator(theme)}>
              <Text style={$currentStepText(theme)}>
                🎬 Playing Step {currentPlayingStep.step_number}
              </Text>
            </View>
          )}

          {/* Loop Status Indicator */}
          {(isLooping || isAdvancedLooping) && (
            <View style={$loopStatusIndicator(theme)}>
              <Text style={$loopStatusText(theme)}>
                {isAdvancedLooping 
                  ? loopMode === 'custom' 
                    ? `🔄 Custom Loop: ${formatTime(loopStartTime)} - ${formatTime(loopEndTime)}`
                    : `🔄 Advanced Loop: ${selectedSteps.length > 1 ? 'Steps ' + selectedSteps.join(', ') : 'Step ' + selectedSteps[0]}`
                  : `🔄 Looping Step ${currentLoopStep?.step_number}`
                }
              </Text>
            </View>
          )}

          {/* Custom Video Controls */}
          <View style={$controlsContainer}>
            <TouchableOpacity style={$controlButton(theme)} onPress={togglePlayPause}>
              <MaterialIcons 
                name={paused ? "play-arrow" : "pause"} 
                size={32} 
                color="white" 
              />
            </TouchableOpacity>
            
            <View style={$timeContainer}>
              <Text style={$timeText}>{formatTime(currentTime)}</Text>
              <Text style={$timeText}> / </Text>
              <Text style={$timeText}>{formatTime(duration)}</Text>
            </View>

            <TouchableOpacity style={$controlButton(theme)} onPress={openStepsModal}>
              <MaterialIcons 
                name="menu" 
                size={24} 
                color="white" 
              />

            </TouchableOpacity>

            {/* <TouchableOpacity style={$controlButton(theme)} onPress={openControlsModal}>
              <MaterialIcons 
                name="settings" 
                size={24} 
                color="white" 
              />
            </TouchableOpacity> */}
          </View>

          {/* Progress Bar */}
          <View style={$progressContainer}>
            <Slider
              style={$progressSlider}
              minimumValue={0}
              maximumValue={duration || 1}
              value={currentTime}
              onValueChange={onSeek}
              onSlidingStart={onSeekStart}
              onSlidingComplete={onSeekComplete}
              minimumTrackTintColor={theme.colors.tint}
              maximumTrackTintColor="rgba(255, 255, 255, 0.3)"
              thumbTintColor="white"
            />
          </View>
        </View>

         {/* <View style={$infoContainer}>
            <Text style={$titleText}>{breakdownData.title}</Text>
            {breakdownData.duration && (
              <Text style={$infoText}>Duration: {Math.round(breakdownData.duration)}s</Text>
            )}
            {breakdownData.bpm && (
              <Text style={$infoText}>BPM: {breakdownData.bpm}</Text>
            )}
            {breakdownData.steps && (
              <Text style={$infoText}>Steps: {breakdownData.steps.length}</Text>
            )}
         </View> */}
        </View>

        {/* Steps Modal */}
        <Modal
          visible={showStepsModal}
          transparent={true}
          animationType="slide"
          onRequestClose={closeStepsModal}
        >
          <GestureHandlerRootView style={$modalOverlay}>
            <Animated.View 
              style={[
                $controlsModalContainer(theme),
                { 
                  height: screenHeight * 0.7,
                  transform: [{ translateY: translateY }]
                }
              ]}
            >
              <PanGestureHandler
                onGestureEvent={onPanGestureEvent}
                onHandlerStateChange={onPanHandlerStateChange}
              >
                <View style={$modalHeader(theme)}>
                  <View style={$modalHandle(theme)} />
                  <Text style={$modalTitle(theme)}>Dance Steps</Text>
                  <TouchableOpacity onPress={closeStepsModal} style={$closeButton}>
                    <MaterialIcons name="close" size={24} color={theme.colors.text} />
                  </TouchableOpacity>
                </View>
              </PanGestureHandler>

                {/* Steps List */}
                <ScrollView 
                  style={$modalContent(theme)}
                  contentContainerStyle={$modalScrollContent(theme)}
                  showsVerticalScrollIndicator={false}
                >
                  {breakdownData.steps?.map((step, index) => (
                    <TouchableOpacity
                      key={index}
                      style={$stepItem(theme)}
                      onPress={() => handleStepSelection(step)}
                    >
                      <View style={$stepHeader}>
                        
                        <Text style={$stepNumber(theme)}>Step {step.step_number}</Text>
                        <Text style={$stepTime(theme)}>
                          {formatTime(parseTimeString(step.start_timestamp))} - {formatTime(parseTimeString(step.end_timestamp))}
                        </Text>
                        <MaterialIcons 
                          name={"play-arrow"} 
                          size={32} 
                          color="white" 
                        />
                      </View>
                      {/* <Text style={$stepName(theme)}>{step.step_name}</Text> */}
                      {/* <Text style={$stepDescription(theme)}>{step.global_description}</Text> */}
                      
                      {/* Body Instructions */}
                      {/* <View style={$bodyInstructions(theme)}>
                        <Text style={$instructionTitle(theme)}>Body Instructions:</Text>
                        <Text style={$instructionText(theme)}>Head: {step.description.head}</Text>
                        <Text style={$instructionText(theme)}>Hands: {step.description.hands}</Text>
                        <Text style={$instructionText(theme)}>Shoulders: {step.description.shoulders}</Text>
                        <Text style={$instructionText(theme)}>Torso: {step.description.torso}</Text>
                        <Text style={$instructionText(theme)}>Legs: {step.description.legs}</Text>
                        <Text style={$instructionText(theme)}>Body Angle: {step.description.bodyAngle}</Text>
                      </View>

                      {step.style_and_history && (
                        <Text style={$stepStyle(theme)}>Style: {step.style_and_history}</Text>
                      )}
                      
                      {step.spice_it_up && (
                        <Text style={$stepSpice(theme)}>Spice it up: {step.spice_it_up}</Text>
                      )} */}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
            </Animated.View>
          </GestureHandlerRootView>
        </Modal>

        {/* Controls Modal */}
        <Modal
          visible={showControlsModal}
          transparent={true}
          animationType="slide"
          onRequestClose={closeControlsModal}
        >
          <GestureHandlerRootView style={$modalOverlay}>
            <Animated.View 
              style={[
                $controlsModalContainer(theme),
                { 
                  height: screenHeight * 0.7,
                  transform: [{ translateY: translateY }]
                }
              ]}
            >
              <PanGestureHandler
                onGestureEvent={onPanGestureEvent}
                onHandlerStateChange={onPanHandlerStateChange}
              >
                <View style={$modalHeader(theme)}>
                  <View style={$modalHandle(theme)} />
                  <Text style={$modalTitle(theme)}>Speed Controls</Text>
                  <TouchableOpacity onPress={closeControlsModal} style={$closeButton}>
                    <MaterialIcons name="close" size={24} color={theme.colors.text} />
                  </TouchableOpacity>
                </View>
              </PanGestureHandler>
              
              <ScrollView 
                style={$modalContent(theme)}
                contentContainerStyle={$modalScrollContent(theme)}
                showsVerticalScrollIndicator={false}
              >
                {/* <View style={$currentSettingsContainer(theme)}>
                  <View style={$currentSettingsRow}>
                    <Text style={$currentSettingsLabel(theme)}>Current Speed:</Text>
                    <Text style={$currentSettingsValue(theme)}>{playbackRate}x</Text>
                  </View>
                </View> */}
                
                {/* Speed Control Section */}
                <View style={$controlSection(theme)}>
                  <Text style={$controlSectionTitle(theme)}>Select Playback Speed</Text>
                  <View style={$speedOptionsContainer}>
                    {speedOptions.map((speed) => (
                      <TouchableOpacity
                        key={speed}
                        style={[
                          $speedOption(theme),
                          playbackRate === speed && $speedOptionActive(theme)
                        ]}
                        onPress={() => changePlaybackRate(speed)}
                      >
                        <Text style={[
                          $speedOptionText(theme),
                          playbackRate === speed && $speedOptionTextActive(theme)
                        ]}>
                          {speed}x
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </ScrollView>

              {/* Sticky Done Button */}
              <View style={$stickyActionButtonsContainer(theme)}>
                <TouchableOpacity 
                  style={[$actionButton(theme), $startButton(theme)]}
                  onPress={closeControlsModal}
                >
                  <MaterialIcons name="check" size={20} color={theme.colors.palette.neutral100} />
                  <Text style={$actionButtonText(theme)}>Done</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </GestureHandlerRootView>
        </Modal>

        {/* Loop Settings Modal */}
        <Modal
          visible={showLoopSettingsModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowLoopSettingsModal(false)}
        >
          <GestureHandlerRootView style={$modalOverlay}>
            <Animated.View 
              style={[
                $loopSettingsModalContainer(theme),
                { 
                  height: screenHeight * 0.7,
                  transform: [{ translateY: translateY }]
                }
              ]}
            >
              <PanGestureHandler
                onGestureEvent={onPanGestureEvent}
                onHandlerStateChange={onPanHandlerStateChange}
              >
                <View style={$modalHeader(theme)}>
                  <View style={$modalHandle(theme)} />
                  <Text style={$modalTitle(theme)}>Loop Settings</Text>
                  <TouchableOpacity onPress={() => setShowLoopSettingsModal(false)} style={$closeButton}>
                    <MaterialIcons name="close" size={24} color={theme.colors.text} />
                  </TouchableOpacity>
                </View>
              </PanGestureHandler>
              
              <ScrollView 
                style={$modalContent(theme)}
                contentContainerStyle={$modalScrollContent(theme)}
                showsVerticalScrollIndicator={false}
              >
                {/* Loop Mode Selection */}
                <View style={$loopModeSection(theme)}>
                  <Text style={$sectionTitle(theme)}>Loop Mode</Text>
                  
                  <TouchableOpacity 
                    style={[$modeButton(theme), loopMode === 'custom' && $modeButtonActive(theme)]}
                    onPress={() => setLoopMode('custom')}
                  >
                    <MaterialIcons 
                      name="schedule" 
                      size={20} 
                      color={loopMode === 'custom' ? theme.colors.palette.primary500 : theme.colors.text} 
                    />
                    <Text style={[$modeButtonText(theme), loopMode === 'custom' && $modeButtonTextActive(theme)]}>
                      Custom Timestamps
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={[$modeButton(theme), loopMode === 'steps' && $modeButtonActive(theme)]}
                    onPress={() => setLoopMode('steps')}
                  >
                    <MaterialIcons 
                      name="list" 
                      size={20} 
                      color={loopMode === 'steps' ? theme.colors.palette.primary500 : theme.colors.text} 
                    />
                    <Text style={[$modeButtonText(theme), loopMode === 'steps' && $modeButtonTextActive(theme)]}>
                      Select Steps
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Custom Timestamp Input */}
                {loopMode === 'custom' && (
                  <View style={$customTimeSection(theme)}>
                    <Text style={$sectionTitle(theme)}>Custom Time Range</Text>
                    
                    <View style={$timeInputRow}>
                      <View style={$timeInputContainer}>
                        <Text style={$timeInputLabel(theme)}>Start Time</Text>
                        <TextInput
                          style={$timeInput(theme)}
                          value={customStartTime}
                          onChangeText={setCustomStartTime}
                          placeholder="00:00.000"
                          placeholderTextColor={theme.colors.textDim}
                        />
                      </View>
                      
                      <View style={$timeInputContainer}>
                        <Text style={$timeInputLabel(theme)}>End Time</Text>
                        <TextInput
                          style={$timeInput(theme)}
                          value={customEndTime}
                          onChangeText={setCustomEndTime}
                          placeholder="00:00.000"
                          placeholderTextColor={theme.colors.textDim}
                        />
                      </View>
                    </View>
                  </View>
                )}

                {/* Step Selection */}
                {loopMode === 'steps' && (
                  <View style={$stepSelectionSection(theme)}>
                    <Text style={$sectionTitle(theme)}>Select Steps (Consecutive Only)</Text>
                    <Text style={$stepSelectionHint(theme)}>
                      Select consecutive steps to loop. Non-consecutive selections are not allowed.
                    </Text>
                    
                    <View style={$stepsGrid}>
                      {breakdownData.steps?.map((step, index) => (
                        <TouchableOpacity
                          key={step.step_number}
                          style={[
                            $stepSelectionButton(theme),
                            selectedSteps.includes(step.step_number) && $stepSelectionButtonActive(theme)
                          ]}
                          onPress={() => toggleStepSelection(step.step_number)}
                        >
                          <Text style={[
                            $stepSelectionButtonText(theme),
                            selectedSteps.includes(step.step_number) && $stepSelectionButtonTextActive(theme)
                          ]}>
                            {step.step_number}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    
                    {selectedSteps.length > 0 && (
                      <Text style={$selectedStepsText(theme)}>
                        Selected: {selectedSteps.sort((a, b) => a - b).join(', ')}
                      </Text>
                    )}
                  </View>
                )}

              </ScrollView>

              {/* Sticky Action Buttons */}
              <View style={$stickyActionButtonsContainer(theme)}>
                <TouchableOpacity 
                  style={[$actionButton(theme), $stopButton(theme)]}
                  onPress={stopAdvancedLoop}
                >
                  <MaterialIcons name="stop" size={20} color={theme.colors.palette.neutral100} />
                  <Text style={$actionButtonText(theme)}>Stop Loop</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[$actionButton(theme), $startButton(theme)]}
                  onPress={startAdvancedLoop}
                >
                  <MaterialIcons name="play-arrow" size={20} color={theme.colors.palette.neutral100} />
                  <Text style={$actionButtonText(theme)}>Start Loop</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </GestureHandlerRootView>
        </Modal>

        {/* Voice AI Button */}
        <VoiceButton position="top-right" />
      </Screen>
    )
  }

const $container = StyleSheet.create({
  container: {
    flex: 1,
  },
}).container

const $contentContainer = StyleSheet.create({
  contentContainer: {
    flex: 1,
    padding: 2,
  },
}).contentContainer

const $videoContainer = StyleSheet.create({
  videoContainer: {
    flex: 1,
    backgroundColor: '#000',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 16,
    position: 'relative',
  },
}).videoContainer

const $video = StyleSheet.create({
  video: {
    width: '100%',
    height: '100%',
  },
}).video

// Floating Loop Button Styles
const $floatingLoopButton = (theme: any) => ({
  position: 'absolute' as const,
  top: 16,
  right: 16,
  width: 48,
  height: 48,
  borderRadius: 24,
  backgroundColor: theme.colors.background,
  borderWidth: 2,
  borderColor: theme.colors.border,
  justifyContent: 'center' as const,
  alignItems: 'center' as const,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.25,
  shadowRadius: 3.84,
  elevation: 5,
  zIndex: 1000,
})

const $floatingLoopButtonActive = (theme: any) => ({
  backgroundColor: theme.colors.palette.primary100,
  borderColor: theme.colors.palette.primary500,
  shadowColor: theme.colors.palette.primary500,
  shadowOpacity: 0.4,
})

const $loopStatusIndicator = (theme: any) => ({
  position: 'absolute' as const,
  top: 16,
  left: 16,
  backgroundColor: theme.colors.palette.primary500,
  paddingHorizontal: 12,
  paddingVertical: 6,
  borderRadius: 16,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.25,
  shadowRadius: 3.84,
  elevation: 5,
  zIndex: 1000,
})

const $loopStatusText = (theme: any) => ({
  color: theme.colors.palette.neutral100,
  fontSize: 12,
  fontWeight: '600' as const,
})

const $currentStepIndicator = (theme: any) => ({
  position: 'absolute' as const,
  top: 16,
  left: 16,
  backgroundColor: theme.colors.palette.secondary500,
  paddingHorizontal: 12,
  paddingVertical: 6,
  borderRadius: 16,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.25,
  shadowRadius: 3.84,
  elevation: 5,
})

const $currentStepText = (theme: any) => ({
  color: theme.colors.palette.neutral100,
  fontSize: 12,
  fontWeight: '600' as const,
})

// Right-Side Floating Control Panel
const $rightControlPanel = (theme: any) => ({
  position: 'absolute' as const,
  right: 16,
  top: 100, // Fixed position instead of percentage
  flexDirection: 'column' as const,
  alignItems: 'center' as const,
  gap: 8, // Space between button+label groups
  zIndex: 1000,
  // NO background - pure floating overlay
})

// Individual Control Item (Button + Label)
const $controlItem = {
  alignItems: 'center' as const,
  gap: 4, // Small gap between button and label
}

// Circular Floating Control Button
const $floatingControlButton = (theme: any) => ({
  width: 48,
  height: 48,
  borderRadius: 24,
  backgroundColor: 'rgba(0, 0, 0, 0.4)', // Semi-transparent dark
  justifyContent: 'center' as const,
  alignItems: 'center' as const,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.3,
  shadowRadius: 4,
  elevation: 5,
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.1)', // Subtle border
})

// Active State (for loop, mirror)
const $floatingControlButtonActive = (theme: any) => ({
  backgroundColor: 'rgba(255, 255, 255, 0.9)', // Brighter when active
  borderColor: 'rgba(255, 255, 255, 0.5)',
  transform: [{ scale: 1.05 }],
})

// Disabled State
const $floatingControlButtonDisabled = (theme: any) => ({
  opacity: 0.5,
  backgroundColor: 'rgba(0, 0, 0, 0.3)',
})

// Text Label Below Button
const $controlLabel = (theme: any) => ({
  fontSize: 12,
  color: 'white',
  fontWeight: '500' as const,
  textAlign: 'center' as const,
  textShadowColor: 'rgba(0, 0, 0, 0.8)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 2,
  maxWidth: 60,
})

// Label Active State
const $controlLabelActive = (theme: any) => ({
  color: theme.colors.palette.primary500,
  fontWeight: '600' as const,
})

// Speed Control Button (slightly taller to accommodate text)
const $speedControlButton = (theme: any) => ({
  width: 48,
  height: 56,
  borderRadius: 24,
  backgroundColor: 'rgba(0, 0, 0, 0.3)', // Semi-transparent dark
  justifyContent: 'center' as const,
  alignItems: 'center' as const,
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.3)',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.3,
  shadowRadius: 4,
  elevation: 4,
})

// Speed Indicator Text (inside the speed button)
const $speedIndicatorText = {
  fontSize: 10,
  color: 'white',
  fontWeight: '700' as const,
  textAlign: 'center' as const,
  marginTop: 2,
  textShadowColor: 'rgba(0, 0, 0, 0.8)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 2,
}

// Stop Loop Button (angry colors)
const $stopLoopButton = (theme: any) => ({
  width: 48,
  height: 48,
  borderRadius: 24,
  backgroundColor: 'rgba(239, 68, 68, 0.9)', // Angry red background
  justifyContent: 'center' as const,
  alignItems: 'center' as const,
  borderWidth: 1,
  borderColor: 'rgba(239, 68, 68, 1)', // Solid red border
  shadowColor: '#EF4444', // Red shadow
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.4,
  shadowRadius: 6,
  elevation: 6,
})

// Stop Loop Label (angry colors)
const $stopLoopLabel = (theme: any) => ({
  fontSize: 12,
  color: '#EF4444', // Angry red text
  fontWeight: '600' as const,
  textAlign: 'center' as const,
  textShadowColor: 'rgba(0, 0, 0, 0.8)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 2,
  maxWidth: 60,
})

// Video Control Button (for bottom controls)
const $controlButton = (theme: any) => ({
  padding: 8,
  borderRadius: 20,
  backgroundColor: 'rgba(255, 255, 255, 0)',
})

// Loop Settings Modal Styles
const $loopSettingsModalContainer = (theme: any) => ({
  position: 'absolute' as const,
  bottom: 0,
  left: 0,
  right: 0,
  backgroundColor: theme.colors.background,
  borderTopLeftRadius: 24,
  borderTopRightRadius: 24,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: -8,
  },
  shadowOpacity: 0.15,
  shadowRadius: 16,
  elevation: 12,
  borderTopWidth: 1,
  borderTopColor: theme.colors.border,
})

const $loopModeSection = (theme: any) => ({
  padding: 20,
  borderBottomWidth: 1,
  borderBottomColor: theme.colors.border,
  backgroundColor: theme.colors.background,
})

const $sectionTitle = (theme: any) => ({
  fontSize: 20,
  fontWeight: '700' as const,
  color: theme.colors.text,
  marginBottom: 16,
  letterSpacing: 0.5,
})

const $modeButton = (theme: any) => ({
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  padding: 16,
  marginBottom: 12,
  borderRadius: 12,
  borderWidth: 2,
  borderColor: theme.colors.border,
  backgroundColor: theme.colors.background,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.05,
  shadowRadius: 4,
  elevation: 2,
})

const $modeButtonActive = (theme: any) => ({
  borderColor: theme.colors.palette.primary500,
  backgroundColor: theme.colors.palette.background,
  shadowColor: theme.colors.palette.primary500,
  shadowOpacity: 0.2,
  shadowRadius: 8,
  elevation: 4,
})

const $modeButtonText = (theme: any) => ({
  marginLeft: 12,
  fontSize: 17,
  color: theme.colors.text,
  fontWeight: '500' as const,
})

const $modeButtonTextActive = (theme: any) => ({
  color: theme.colors.palette.primary500,
  fontWeight: '700' as const,
})

const $customTimeSection = (theme: any) => ({
  padding: 20,
  borderBottomWidth: 1,
  borderBottomColor: theme.colors.border,
  backgroundColor: theme.colors.background,
})

const $timeInputRow = {
  flexDirection: 'row' as const,
  gap: 12,
}

const $timeInputContainer = {
  flex: 1,
}

const $timeInputLabel = (theme: any) => ({
  fontSize: 15,
  color: theme.colors.text,
  marginBottom: 8,
  fontWeight: '600' as const,
})

const $timeInput = (theme: any) => ({
  borderWidth: 2,
  borderColor: theme.colors.border,
  borderRadius: 12,
  padding: 16,
  fontSize: 17,
  color: theme.colors.text,
  backgroundColor: theme.colors.background,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: 1,
  },
  shadowOpacity: 0.05,
  shadowRadius: 2,
  elevation: 1,
})

const $stepSelectionSection = (theme: any) => ({
  padding: 20,
  borderBottomWidth: 1,
  borderBottomColor: theme.colors.border,
  backgroundColor: theme.colors.background,
})

const $stepSelectionHint = (theme: any) => ({
  fontSize: 15,
  color: theme.colors.textDim,
  marginBottom: 16,
  fontStyle: 'italic' as const,
  lineHeight: 22,
})

const $stepsGrid = {
  flexDirection: 'row' as const,
  flexWrap: 'wrap' as const,
  gap: 12,
  marginBottom: 16,
}

const $stepSelectionButton = (theme: any) => ({
  width: 48,
  height: 48,
  borderRadius: 24,
  borderWidth: 2,
  borderColor: theme.colors.border,
  backgroundColor: theme.colors.background,
  justifyContent: 'center' as const,
  alignItems: 'center' as const,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.05,
  shadowRadius: 4,
  elevation: 2,
})

const $stepSelectionButtonActive = (theme: any) => ({
  borderColor: theme.colors.palette.primary500,
  backgroundColor: theme.colors.palette.primary100,
  shadowColor: theme.colors.palette.primary500,
  shadowOpacity: 0.2,
  shadowRadius: 6,
  elevation: 4,
})

const $stepSelectionButtonText = (theme: any) => ({
  fontSize: 17,
  fontWeight: '700' as const,
  color: theme.colors.text,
})

const $stepSelectionButtonTextActive = (theme: any) => ({
  color: theme.colors.palette.primary500,
})

const $selectedStepsText = (theme: any) => ({
  fontSize: 15,
  color: theme.colors.palette.primary500,
  fontWeight: '700' as const,
  marginTop: 8,
})


const $actionButton = (theme: any) => ({
  flex: 1,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  padding: 16,
  borderRadius: 12,
  gap: 8,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: 4,
  },
  shadowOpacity: 0.15,
  shadowRadius: 8,
  elevation: 6,
})

const $stopButton = (theme: any) => ({
  backgroundColor: theme.colors.text,
  shadowColor: theme.colors.text,
  shadowOpacity: 0.3,
})

const $startButton = (theme: any) => ({
  backgroundColor: theme.colors.palette.primary500,
  shadowColor: theme.colors.palette.primary500,
  shadowOpacity: 0.3,
})

const $actionButtonText = (theme: any) => ({
  fontSize: 17,
  fontWeight: '700' as const,
  color: theme.colors.palette.neutral100,
  letterSpacing: 0.5,
})

const $modalContent = (theme: any) => ({
  flex: 1,
  backgroundColor: theme.colors.background,
})

const $modalScrollContent = (theme: any) => ({
  paddingBottom: 100, // Extra padding to account for sticky buttons
})

const $stickyActionButtonsContainer = (theme: any) => ({
  position: 'absolute' as const,
  bottom: 0,
  left: 0,
  right: 0,
  flexDirection: 'row' as const,
  padding: 20,
  gap: 16,
  backgroundColor: theme.colors.background,
  borderTopWidth: 1,
  borderTopColor: theme.colors.border,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: -4,
  },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 8,
})

const $loadingContainer = StyleSheet.create({
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    zIndex: 2,
  },
}).loadingContainer

const $errorContainer = StyleSheet.create({
  errorContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    zIndex: 2,
  },
}).errorContainer

const $errorText = StyleSheet.create({
  errorText: {
    color: 'white',
    fontSize: 16,
    textAlign: 'center',
  },
}).errorText

const $controlsContainer = StyleSheet.create({
  controlsContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    zIndex: 1,
  },
}).controlsContainer


const $timeContainer = StyleSheet.create({
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
}).timeContainer

const $timeText = StyleSheet.create({
  timeText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },
}).timeText

const $progressContainer = StyleSheet.create({
  progressContainer: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    zIndex: 1,
  },
}).progressContainer

const $progressSlider = StyleSheet.create({
  progressSlider: {
    width: '100%',
    height: 20,
  },
}).progressSlider

// Modal Styles - Theme Compatible
const $modalOverlay = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
}).modalOverlay

const $modalBackdrop = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
}).modalBackdrop

const $modalContainer = (theme: any, modalHeight: number, screenHeight: number) => StyleSheet.create({
  modalContainer: {
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: screenHeight * modalHeight,
    minHeight: screenHeight * 0.3,
    maxHeight: screenHeight * 0.9,
  },
}).modalContainer

const $modalHeader = (theme: any) => StyleSheet.create({
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
}).modalHeader

const $modalHandle = (theme: any) => StyleSheet.create({
  modalHandle: {
    width: 48,
    height: 5,
    backgroundColor: theme.colors.textDim,
    borderRadius: 3,
    position: 'absolute',
    top: 10,
    left: '50%',
    marginLeft: -24,
    opacity: 0.6,
  },
}).modalHandle

const $modalTitle = (theme: any) => StyleSheet.create({
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    color: theme.colors.text,
    letterSpacing: 0.5,
  },
}).modalTitle

const $closeButton = StyleSheet.create({
  closeButton: {
    padding: 4,
  },
}).closeButton

const $stepsList = (theme: any) => StyleSheet.create({
  stepsList: {
    flex: 1,
    padding: 16,
    backgroundColor: theme.colors.background,
  },
}).stepsList

const $stepItem = (theme: any) => StyleSheet.create({
  stepItem: {
    backgroundColor: theme.colors.palette.neutral300,
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 20,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.palette.primary500,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1,
    borderColor: theme.colors.palette.neutral200,
    marginTop:8
  },
}).stepItem

const $stepHeader = StyleSheet.create({
  stepHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
}).stepHeader

const $stepNumber = (theme: any) => StyleSheet.create({
  stepNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.text,
    letterSpacing: 0.5,
  },
}).stepNumber

const $stepTime = (theme: any) => StyleSheet.create({
  stepTime: {
    fontSize: 13,
    color: theme.colors.text,
    backgroundColor: theme.colors.palette.background,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    fontWeight: '600',
    borderWidth: 1,
    borderColor: theme.colors.palette.primary500,
  },
}).stepTime

const $stepName = (theme: any) => StyleSheet.create({
  stepName: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
    color: theme.colors.text,
    letterSpacing: 0.3,
  },
}).stepName

const $stepDescription = (theme: any) => StyleSheet.create({
  stepDescription: {
    fontSize: 15,
    color: theme.colors.textDim,
    marginBottom: 16,
    lineHeight: 22,
    fontWeight: '500',
  },
}).stepDescription

const $bodyInstructions = (theme: any) => StyleSheet.create({
  bodyInstructions: {
    backgroundColor: theme.colors.palette.neutral200,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.colors.palette.neutral300,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
}).bodyInstructions

const $instructionTitle = (theme: any) => StyleSheet.create({
  instructionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 12,
    letterSpacing: 0.3,
  },
}).instructionTitle

const $instructionText = (theme: any) => StyleSheet.create({
  instructionText: {
    fontSize: 13,
    color: theme.colors.textDim,
    marginBottom: 6,
    lineHeight: 18,
    fontWeight: '500',
  },
}).instructionText

const $stepStyle = (theme: any) => StyleSheet.create({
  stepStyle: {
    fontSize: 13,
    color: theme.colors.palette.primary500,
    fontStyle: 'italic',
    marginBottom: 8,
    fontWeight: '600',
    backgroundColor: theme.colors.palette.primary100,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.palette.primary200,
  },
}).stepStyle

const $stepSpice = (theme: any) => StyleSheet.create({
  stepSpice: {
    fontSize: 13,
    color: theme.colors.palette.secondary500,
    fontWeight: '600',
    backgroundColor: theme.colors.palette.secondary100,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.palette.secondary200,
  },
}).stepSpice

// Controls Modal Styles
const $controlsModalContainer = (theme: any) => ({
  position: 'absolute' as const,
  bottom: 0,
  left: 0,
  right: 0,
  backgroundColor: theme.colors.background,
  borderTopLeftRadius: 24,
  borderTopRightRadius: 24,
  shadowColor: '#000',
  shadowOffset: {
    width: 0,
    height: -8,
  },
  shadowOpacity: 0.15,
  shadowRadius: 16,
  elevation: 12,
  borderTopWidth: 1,
  borderTopColor: theme.colors.border,
})

const $controlsModalHeader = (theme: any) => StyleSheet.create({
  controlsModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
}).controlsModalHeader

const $controlsModalTitle = (theme: any) => StyleSheet.create({
  controlsModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.text,
    letterSpacing: 0.5,
  },
}).controlsModalTitle

const $controlSection = (theme: any) => StyleSheet.create({
  controlSection: {
    marginBottom: 25,
    marginTop: 20,
    paddingHorizontal: 20,
  },
}).controlSection

const $controlSectionTitle = (theme: any) => StyleSheet.create({
  controlSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 16,
    letterSpacing: 0.5,
  },
}).controlSectionTitle

const $speedOptionsContainer = StyleSheet.create({
  speedOptionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
}).speedOptionsContainer

const $speedOption = (theme: any) => StyleSheet.create({
  speedOption: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    minWidth: 70,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
}).speedOption

const $speedOptionActive = (theme: any) => StyleSheet.create({
  speedOptionActive: {
    backgroundColor: theme.colors.palette.primary500,
    borderColor: theme.colors.palette.primary500,
    shadowColor: theme.colors.palette.primary500,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
}).speedOptionActive

const $speedOptionText = (theme: any) => StyleSheet.create({
  speedOptionText: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.text,
  },
}).speedOptionText

const $speedOptionTextActive = (theme: any) => StyleSheet.create({
  speedOptionTextActive: {
    color: theme.colors.palette.neutral100,
  },
}).speedOptionTextActive

const $mirrorToggle = (theme: any) => StyleSheet.create({
  mirrorToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
}).mirrorToggle

const $mirrorToggleTrack = (theme: any) => StyleSheet.create({
  mirrorToggleTrack: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.palette.neutral300,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
}).mirrorToggleTrack

const $mirrorToggleTrackActive = (theme: any) => StyleSheet.create({
  mirrorToggleTrackActive: {
    backgroundColor: theme.colors.tint,
  },
}).mirrorToggleTrackActive

const $mirrorToggleThumb = (theme: any) => StyleSheet.create({
  mirrorToggleThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'white',
    shadowColor: theme.colors.shadow,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
}).mirrorToggleThumb

const $mirrorToggleThumbActive = (theme: any) => StyleSheet.create({
  mirrorToggleThumbActive: {
    transform: [{ translateX: 22 }],
  },
}).mirrorToggleThumbActive

const $mirrorToggleLabel = (theme: any) => StyleSheet.create({
  mirrorToggleLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: theme.colors.text,
  },
}).mirrorToggleLabel

const $currentSettingsContainer = (theme: any) => StyleSheet.create({
  currentSettingsContainer: {
    backgroundColor: theme.colors.palette.primary100,
    borderRadius: 16,
    padding: 20,
    margin: 20,
    borderWidth: 2,
    borderColor: theme.colors.palette.primary200,
    shadowColor: theme.colors.palette.primary500,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
}).currentSettingsContainer

const $currentSettingsTitle = (theme: any) => StyleSheet.create({
  currentSettingsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 12,
  },
}).currentSettingsTitle

const $currentSettingsRow = StyleSheet.create({
  currentSettingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
}).currentSettingsRow

const $currentSettingsLabel = (theme: any) => StyleSheet.create({
  currentSettingsLabel: {
    fontSize: 16,
    color: theme.colors.text,
    fontWeight: '600',
  },
}).currentSettingsLabel

const $currentSettingsValue = (theme: any) => StyleSheet.create({
  currentSettingsValue: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.palette.primary500,
  },
}).currentSettingsValue


const $infoContainer = StyleSheet.create({
  infoContainer: {
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 8,
  },
}).infoContainer

const $titleText = StyleSheet.create({
  titleText: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
}).titleText

const $infoText = StyleSheet.create({
  infoText: {
    fontSize: 14,
    marginBottom: 4,
    opacity: 0.8,
  },
}).infoText

const $noDataText = StyleSheet.create({
  noDataText: {
    fontSize: 18,
    textAlign: 'center',
    opacity: 0.6,
  },
}).noDataText
