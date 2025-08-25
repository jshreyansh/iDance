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

export const DesktopLearningPlaygroundScreen = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const route = useRoute()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  
  const [breakdownData, setBreakdownData] = useState<DanceBreakdownResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Video and step states
  const [currentStep, setCurrentStep] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1.0)
  const [isMirrored, setIsMirrored] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [videoDuration, setVideoDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [videoLoading, setVideoLoading] = useState(true)
  const [isLooping, setIsLooping] = useState(false)
  const [loopStepIndex, setLoopStepIndex] = useState<number | null>(null)
  const [showSpeedSlider, setShowSpeedSlider] = useState(false)
  const [videoNaturalSize, setVideoNaturalSize] = useState<{ width: number; height: number } | null>(null)
  
  // Camera states
  const [cameraAllowed, setCameraAllowed] = useState(false)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [isCameraMirrored, setIsCameraMirrored] = useState(false)
  const [isCameraPaused, setIsCameraPaused] = useState(false)
  
  // Parsed step data
  const [stepInfo, setStepInfo] = useState<StepInfo[]>([])
  
  // Refs
  const videoRef = useRef<Video>(null)
  const cameraVideoRef = useRef<any>(null)

  // Get the breakdown data from route params
  useEffect(() => {
    const params = route.params as any
    if (params?.breakdownData) {
      const data = params.breakdownData
      setBreakdownData(data)
      parseSteps(data.steps)
    }
  }, [route.params])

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
      if (videoRef.current) {
        if (isPlaying) {
          await videoRef.current.pauseAsync()
          setIsPlaying(false)
        } else {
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
      setCurrentStep(stepIndex)
      const step = stepInfo[stepIndex]
      if (videoRef.current && step) {
        await videoRef.current.pauseAsync()
        await videoRef.current.setPositionAsync(step.startSeconds * 1000)
        await videoRef.current.setRateAsync(playbackRate, true)
        setIsPlaying(true)
        await videoRef.current.playAsync()
      }
    } catch (error) {
      console.error('Step selection error:', error)
      Alert.alert('Error', 'Failed to jump to step')
    }
  }

  const handleSpeedSliderChange = async (value: number) => {
    setPlaybackRate(value)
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

  const handleLoopToggle = async () => {
    const newLoopingState = !isLooping
    setIsLooping(newLoopingState)
    
    if (newLoopingState) {
      // If turning on looping, start looping the current step
      const currentStepData = stepInfo[currentStep]
      if (videoRef.current && currentStepData) {
        try {
          // Set the loop step index
          setLoopStepIndex(currentStep)
          
          // Jump to the start of the current step and start playing
          await videoRef.current.pauseAsync()
          await videoRef.current.setPositionAsync(currentStepData.startSeconds * 1000)
          await videoRef.current.setRateAsync(playbackRate, true)
          setIsPlaying(true)
          await videoRef.current.playAsync()
        } catch (error) {
          console.error('Loop start error:', error)
          setIsLooping(false)
          setLoopStepIndex(null)
        }
      }
    } else {
      // If turning off looping, clear the loop step index
      setLoopStepIndex(null)
    }
  }

  // Video status update handler
  const handleVideoStatusUpdate = (status: AVPlaybackStatus) => {
    try {
      if (status.isLoaded) {
        if (videoLoading) {
          setVideoLoading(false)
        }
        
        setIsPlaying(status.isPlaying)
        setVideoDuration((status.durationMillis || 0) / 1000)
        setCurrentTime((status.positionMillis || 0) / 1000)
        
        // Update highlighted step based on current playback time
        if (stepInfo.length > 0) {
          const t = (status.positionMillis || 0) / 1000
          const idx = stepInfo.findIndex(s => t >= s.startSeconds && t < s.endSeconds)
          if (idx !== -1 && idx !== currentStep) {
            setCurrentStep(idx)
          }
        }

        // Handle step looping
        if (isLooping && loopStepIndex !== null) {
          const step = stepInfo[loopStepIndex]
          if (step && typeof status.positionMillis === 'number') {
            const posMs = status.positionMillis
            const startMs = step.startSeconds * 1000
            const endMs = step.endSeconds * 1000
            const epsilon = 100 // ms window near the end

            // When at or past the end window, jump back to start
            if (posMs >= endMs - epsilon) {
              videoRef.current?.setPositionAsync(startMs).catch((error) => {
                console.error('Loop setPositionAsync failed:', error)
                // If setPositionAsync fails, disable loop to avoid stuck state
                setIsLooping(false)
                setLoopStepIndex(null)
              })
            }
          }
        }
      } else if (status.error) {
        console.error('Video error:', status.error)
        setVideoLoading(false)
        setError('Failed to load video')
      }
    } catch (error) {
      console.error('Error in handleVideoStatusUpdate:', error)
      setVideoLoading(false)
    }
  }

  // Camera setup for web
  useEffect(() => {
    if (Platform.OS === 'web') {
      navigator.mediaDevices.getUserMedia({ video: { aspectRatio: 9/16 } })
        .then(stream => {
          setCameraAllowed(true)
          setCameraStream(stream)
        })
        .catch(() => {
          setCameraAllowed(false)
          setCameraStream(null)
          setCameraError('Camera permission denied or unavailable.')
        })
    }
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop())
      }
    }
  }, [])

  useEffect(() => {
    if (cameraAllowed && cameraVideoRef.current && cameraStream) {
      cameraVideoRef.current.srcObject = cameraStream
      if (!isCameraPaused) {
        cameraVideoRef.current.play()
      } else {
        cameraVideoRef.current.pause()
      }
    }
  }, [cameraAllowed, cameraStream, isCameraPaused])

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

  return (
    <Screen preset="fixed" safeAreaEdges={["top"]}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.colors.background, borderBottomColor: theme.colors.border }]}>
          <TouchableOpacity onPress={handleBackPress} style={[styles.backButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]}>
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.palette.neutral100} />
            <Text style={[styles.backButtonText, { color: theme.colors.palette.neutral100 }]}>Back</Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: theme.colors.text }]}>{breakdownData.title}</Text>
        </View>

        {/* Main Content - Three Panel Layout */}
        <View style={styles.mainContainer}>
          {/* Left Panel: Controls */}
          <View style={styles.leftPanel}>
            {/* Controls Panel */}
            <View style={[styles.panel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
              <Text style={[styles.panelTitle, { color: theme.colors.text }]}>Dance Choreography Breakdown</Text>
              <Text style={[styles.panelSubtitle, { color: theme.colors.textDim }]}>Learn dance step by step</Text>
              
              {/* Global Controls */}
              <View style={styles.controlsContainer}>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]} onPress={handlePlayPause}>
                  <MaterialIcons name={isPlaying ? "pause" : "play-arrow"} size={20} color={theme.colors.palette.neutral100} />
                  <Text style={[styles.controlButtonText, { color: theme.colors.palette.neutral100 }]}>
                    {isPlaying ? 'Pause' : 'Play'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} onPress={handleMirrorToggle}>
                  <MaterialIcons name="flip" size={20} color={isMirrored ? theme.colors.tint : theme.colors.text} />
                  <Text style={[styles.controlButtonText, { color: isMirrored ? theme.colors.tint : theme.colors.text }]}>Mirror</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} onPress={handleMuteToggle}>
                  <MaterialIcons name={isMuted ? "volume-off" : "volume-up"} size={20} color={theme.colors.text} />
                  <Text style={[styles.controlButtonText, { color: theme.colors.text }]}>
                    {isMuted ? 'Mute' : 'Unmute'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} onPress={() => setShowSpeedSlider(!showSpeedSlider)}>
                  <MaterialIcons name="speed" size={20} color={showSpeedSlider ? theme.colors.tint : theme.colors.text} />
                  <Text style={[styles.controlButtonText, { color: showSpeedSlider ? theme.colors.tint : theme.colors.text }]}>Speed</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} onPress={handleLoopToggle}>
                  <MaterialIcons name="repeat" size={20} color={isLooping ? theme.colors.tint : theme.colors.text} />
                  <Text style={[styles.controlButtonText, { color: isLooping ? theme.colors.tint : theme.colors.text }]}>loop step</Text>
                </TouchableOpacity>
              </View>

              {/* Speed Slider */}
              {showSpeedSlider && (
                <View style={[styles.speedContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
                  <Text style={[styles.speedLabel, { color: theme.colors.text }]}>Speed: {playbackRate.toFixed(2)}x</Text>
                  <Slider
                    style={{ width: '100%', height: 40 }}
                    minimumValue={0.5}
                    maximumValue={2.0}
                    value={playbackRate}
                    onValueChange={handleSpeedSliderChange}
                    minimumTrackTintColor={theme.colors.tint}
                    maximumTrackTintColor={theme.colors.border}
                    thumbTintColor={theme.colors.tint}
                  />
                </View>
              )}

              {/* Timeline Bar */}
              <View style={styles.timelineContainer}>
                <View style={[styles.timelineBar, { backgroundColor: theme.colors.border }]}>
                  {stepInfo.map((step, idx) => {
                    const percent = (step.startSeconds / videoDuration) * 100;
                    const isActive = idx === currentStep;
                    return (
                      <TouchableOpacity
                        key={idx}
                        onPress={() => handleStepSelect(idx)}
                        style={[
                          styles.timelineStep,
                          { left: `${percent}%` },
                          { backgroundColor: isActive ? theme.colors.tint : theme.colors.background },
                          { borderColor: isActive ? theme.colors.tint : theme.colors.border }
                        ]}
                      >
                        <Text style={[styles.timelineStepText, { color: isActive ? theme.colors.palette.neutral100 : theme.colors.text }]}>
                          {idx + 1}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Steps List Panel */}
            <View style={[styles.panel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border, flex: 1 }]}>
              <Text style={[styles.panelTitle, { color: theme.colors.text }]}>Dance Steps</Text>
              <ScrollView style={styles.stepsList} showsVerticalScrollIndicator={false}>
                {stepInfo.map((step, idx) => {
                  const isActive = idx === currentStep;
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.stepCard,
                        { backgroundColor: isActive ? theme.colors.tint + '20' : theme.colors.background },
                        { borderColor: isActive ? theme.colors.tint : theme.colors.border }
                      ]}
                    >
                      <View style={styles.stepHeader}>
                        <View style={styles.stepInfo}>
                          <View style={[styles.stepBadge, { backgroundColor: theme.colors.tint }]}>
                            <Text style={[styles.stepBadgeText, { color: theme.colors.palette.neutral100 }]}>Step {idx + 1}</Text>
                          </View>
                          <Text style={[styles.stepName, { color: theme.colors.text }]}>{step.stepName}</Text>
                        </View>
                        <TouchableOpacity
                          style={[styles.playStepButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]}
                          onPress={(e) => {
                            e.stopPropagation();
                            handleStepSelect(idx);
                          }}
                        >
                          <MaterialIcons name="play-arrow" size={16} color={theme.colors.palette.neutral100} />
                          <Text style={[styles.playStepButtonText, { color: theme.colors.palette.neutral100 }]}>Play</Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={[styles.stepTime, { color: theme.colors.textDim }]}>
                        Time: {formatTime(step.startSeconds)} – {formatTime(step.endSeconds)}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </View>

          {/* Center Panel: Video Player */}
          <View style={[styles.videoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            {videoLoading && (
              <View style={styles.videoLoading}>
                <ActivityIndicator size="large" color={theme.colors.tint} />
                <Text style={[styles.videoLoadingText, { color: theme.colors.text }]}>Loading video...</Text>
              </View>
            )}
            
            <Video
              ref={videoRef}
              source={{ uri: breakdownData.playable_video_url }}
              style={[styles.video, { transform: [{ scaleX: isMirrored ? -1 : 1 }] }]}
              resizeMode={ResizeMode.COVER}
              shouldPlay={false}
              isLooping={isLooping}
              isMuted={isMuted}
              rate={playbackRate}
              useNativeControls={false}
              progressUpdateIntervalMillis={100}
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
              }}
            />
          </View>

          {/* Right Panel: Camera Preview */}
          <View style={[styles.cameraPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            {/* Camera Header */}
            <View style={[styles.cameraHeader, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
              <Text style={[styles.cameraTitle, { color: theme.colors.text }]}>Practice Mirror</Text>
              <Text style={[styles.cameraSubtitle, { color: theme.colors.textDim }]}>(For AI Coaching)</Text>
            </View>

            {/* Camera Feed */}
            <View style={styles.cameraFeed}>
              {cameraError && (
                <View style={styles.cameraError}>
                  <Text style={[styles.cameraErrorText, { color: theme.colors.error }]}>Error: {cameraError}</Text>
                </View>
              )}
              
              {cameraStream ? (
                <View style={styles.cameraVideoContainer}>
                  {/* Camera video will be rendered here via web-specific code */}
                  {Platform.OS === 'web' && (
                    <video
                      ref={cameraVideoRef}
                      autoPlay
                      playsInline
                      muted
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        transform: isCameraMirrored ? 'scaleX(-1)' : 'none',
                        display: isCameraPaused ? 'none' : 'block',
                      }}
                    />
                  )}
                </View>
              ) : (
                <View style={styles.cameraPlaceholder}>
                  <Text style={[styles.cameraPlaceholderText, { color: theme.colors.textDim }]}>Camera Feed Not Available</Text>
                </View>
              )}
              
              {isCameraPaused && (
                <View style={[styles.cameraPaused, { backgroundColor: theme.colors.background + 'E6' }]}>
                  <Text style={[styles.cameraPausedText, { color: theme.colors.text }]}>Video Paused</Text>
                </View>
              )}
            </View>

            {/* Camera Controls */}
            <View style={styles.cameraControls}>
              <TouchableOpacity
                style={[styles.cameraButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
                onPress={() => setIsCameraMirrored(m => !m)}
              >
                <Text style={[styles.cameraButtonText, { color: theme.colors.text }]}>Mirror</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.cameraButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
                onPress={() => setIsCameraPaused(p => !p)}
              >
                <Text style={[styles.cameraButtonText, { color: theme.colors.text }]}>
                  {isCameraPaused ? 'Turn On Video' : 'Turn Off Video'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </GestureHandlerRootView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 16,
  },
  backButtonText: {
    marginLeft: 8,
    fontWeight: '600',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    flex: 1,
  },
  mainContainer: {
    flex: 1,
    flexDirection: 'row',
    padding: 20,
    gap: 20,
  },
  leftPanel: {
    flex: 1,
    minWidth: 400,
    maxWidth: 500,
    gap: 20,
  },
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  panelTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  panelSubtitle: {
    fontSize: 14,
    marginBottom: 20,
  },
  controlsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  controlButton: {
    flex: 1,
    minWidth: 80,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  controlButtonText: {
    fontWeight: '600',
    fontSize: 14,
  },
  speedContainer: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
  speedLabel: {
    fontWeight: '600',
    marginBottom: 8,
  },
  timelineContainer: {
    height: 48,
    marginVertical: 16,
    position: 'relative',
  },
  timelineBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 24,
    height: 6,
    borderRadius: 3,
  },
  timelineStep: {
    position: 'absolute',
    top: 0,
    width: 32,
    height: 32,
    borderWidth: 2,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: -16,
  },
  timelineStepText: {
    fontWeight: '700',
    fontSize: 16,
  },
  stepsList: {
    flex: 1,
  },
  stepCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  stepInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  stepBadgeText: {
    fontWeight: '700',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stepName: {
    fontWeight: '600',
    fontSize: 14,
  },
  playStepButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  playStepButtonText: {
    fontWeight: '600',
    fontSize: 12,
  },
  stepTime: {
    fontSize: 12,
  },
  videoPanel: {
    width: 480,
    height: 720,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  video: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
    borderRadius: 16,
  },
  videoLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    zIndex: 1,
  },
  videoLoadingText: {
    marginTop: 8,
    fontSize: 14,
  },
  cameraPanel: {
    width: 480,
    height: 720,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  cameraHeader: {
    position: 'absolute',
    top: 16,
    left: 16,
    zIndex: 20,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cameraTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  cameraSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  cameraFeed: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  cameraVideoContainer: {
    width: '100%',
    height: '100%',
  },
  cameraError: {
    padding: 20,
  },
  cameraErrorText: {
    textAlign: 'center',
  },
  cameraPlaceholder: {
    padding: 20,
  },
  cameraPlaceholderText: {
    textAlign: 'center',
  },
  cameraPaused: {
    position: 'absolute',
    padding: 20,
    borderRadius: 12,
  },
  cameraPausedText: {
    fontSize: 20,
  },
  cameraControls: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'center',
    paddingHorizontal: 24,
    zIndex: 20,
  },
  cameraButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  cameraButtonText: {
    fontWeight: '600',
    fontSize: 14,
  },
}) 