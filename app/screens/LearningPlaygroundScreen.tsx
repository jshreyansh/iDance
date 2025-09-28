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
import { Camera } from 'expo-camera'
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
  
  // Step Selection States (Phase 1)
  const [selectedSteps, setSelectedSteps] = useState<number[]>([])
  const [totalDuration, setTotalDuration] = useState(0)
  const [isConsecutive, setIsConsecutive] = useState(true)
  const [isValidForRecording, setIsValidForRecording] = useState(false)
  const [showStepSelectionModal, setShowStepSelectionModal] = useState(false)
  const [showRecordButton, setShowRecordButton] = useState(false)
  
  // Video Segment Playback States (Phase 2) - Default to Practice Mode
  const [segmentStartTime, setSegmentStartTime] = useState(0)
  const [segmentEndTime, setSegmentEndTime] = useState(0)
  const [isSegmentMode, setIsSegmentMode] = useState(true) // Default to Practice Mode
  const [segmentPlaybackRate, setSegmentPlaybackRate] = useState(1.0)
  const [showSegmentSpeedSlider, setShowSegmentSpeedSlider] = useState(false)
  
  // Recording States (Phase 3 Mobile)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const [userRecordingBlob, setUserRecordingBlob] = useState<Blob | null>(null)
  const [userRecordingUrl, setUserRecordingUrl] = useState<string | null>(null)
  const [showComparisonModal, setShowComparisonModal] = useState(false)
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null)
  const [recordingChunks, setRecordingChunks] = useState<Blob[]>([])
  const [recordingTimer, setRecordingTimer] = useState<NodeJS.Timeout | null>(null)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [cameraAllowed, setCameraAllowed] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  
  // Mobile Camera States
  const [mobileCameraPermission, setMobileCameraPermission] = useState<boolean | null>(null)
  const [mobileCameraType, setMobileCameraType] = useState<'front' | 'back'>('front')
  const cameraRef = useRef<Camera>(null)
  
  // Synchronized Playback States
  const [isComparisonPlaying, setIsComparisonPlaying] = useState(false)
  const [comparisonPlaybackRate, setComparisonPlaybackRate] = useState(1.0)
  const [referenceVideoRef, setReferenceVideoRef] = useState<Video | null>(null)
  const [userVideoRef, setUserVideoRef] = useState<Video | null>(null)
  const [isUserVideoMirrored, setIsUserVideoMirrored] = useState(false)
  const [isStackedLayout, setIsStackedLayout] = useState(true) // Default to stacked layout
  
  // Validation Popup State
  const [showValidationPopup, setShowValidationPopup] = useState(false)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  
  // Loop Validation Popup State
  const [showLoopValidationPopup, setShowLoopValidationPopup] = useState(false)

  // Validate step selection when it changes
  useEffect(() => {
    validateStepSelection(selectedSteps)
  }, [selectedSteps, stepInfo])

  // Auto-scroll to current step in horizontal navigation
  useEffect(() => {
    const scrollToCurrentStep = () => {
      if (scrollViewRef.current && stepInfo.length > 0) {
        const stepSize = Dimensions.get('window').width < 400 ? 32 : 36
        const gap = Dimensions.get('window').width < 400 ? 8 : 12
        const padding = Dimensions.get('window').width < 400 ? 16 : 20
        
        // Calculate the position to scroll to
        const scrollPosition = (currentStep * (stepSize + gap)) + padding - (Dimensions.get('window').width / 2) + (stepSize / 2)
        
        scrollViewRef.current.scrollTo({
          x: Math.max(0, scrollPosition),
          animated: true,
        })
      }
    }

    // Add a small delay to ensure the scroll view is ready
    const timer = setTimeout(scrollToCurrentStep, 100)
    return () => clearTimeout(timer)
  }, [currentStep, stepInfo.length])
  
  // Refs
  const videoRef = useRef<Video>(null)
  const slideAnim = useRef(new Animated.Value(0)).current
  const drawerAnim = useRef(new Animated.Value(0)).current
  const scrollViewRef = useRef<ScrollView>(null)

  // Get the breakdown data from route params
  useEffect(() => {
    const params = route.params as any
    if (params?.breakdownData) {
      const data = params.breakdownData
      setBreakdownData(data)
      parseSteps(data.steps)
    }
  }, [route.params])

  // Camera setup for web and mobile
  useEffect(() => {
    if (Platform.OS === 'web') {
      navigator.mediaDevices.getUserMedia({ 
        video: { 
          // Don't constrain aspect ratio to allow full camera feed
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user' // Front camera for selfie-style recording
        },
        audio: true 
      })
        .then(stream => {
          setCameraAllowed(true)
          setCameraStream(stream)
        })
        .catch((error) => {
          setCameraAllowed(false)
          setCameraStream(null)
          setCameraError('Camera permission denied or unavailable.')
          console.error('Camera error:', error)
        })
    } else {
      // Mobile camera permission setup
      const setupMobileCamera = async () => {
        try {
          const { status } = await Camera.requestCameraPermissionsAsync()
          setMobileCameraPermission(status === 'granted')
          if (status !== 'granted') {
            setCameraError('Camera permission denied')
          }
        } catch (error) {
          console.error('Mobile camera permission error:', error)
          setCameraError('Failed to request camera permission')
          setMobileCameraPermission(false)
        }
      }
      setupMobileCamera()
    }
    
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop())
      }
    }
  }, [])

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
      if (recordingTimer) {
        clearInterval(recordingTimer)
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
      
      // Cleanup recording states
      if (userRecordingUrl) {
        URL.revokeObjectURL(userRecordingUrl)
      }
    }
  }, [loopTimeout, loadingTimeout, recordingTimer, userRecordingUrl])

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
    
    // Auto-select the first step when steps are loaded
    if (parsedSteps.length > 0) {
      setSelectedSteps([0])
      setCurrentStep(0)
      
      // Initialize Practice Mode with first step as default segment
      const firstStep = parsedSteps[0]
      if (firstStep) {
        setSegmentStartTime(firstStep.startSeconds)
        setSegmentEndTime(firstStep.endSeconds)
      }
    }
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

  // Step Selection Logic (Phase 1)
  const handleStepToggle = (stepIndex: number) => {
    setSelectedSteps(prev => {
      const newSelection = prev.includes(stepIndex)
        ? prev.filter(index => index !== stepIndex)
        : [...prev, stepIndex].sort((a, b) => a - b)
      
      // If looping is active, check if new selection is valid for looping
      if (isLooping && newSelection.length > 0) {
        const sortedSteps = [...newSelection].sort((a, b) => a - b)
        const isConsecutiveSteps = sortedSteps.every((step, index) => {
          if (index === 0) return true
          return step === sortedSteps[index - 1] + 1
        })
        
        if (!isConsecutiveSteps) {
          // Show validation popup but don't change the selection
          setShowLoopValidationPopup(true)
          return prev // Keep previous selection
        } else {
          // Valid consecutive selection - update loop to new selection
          setTimeout(() => {
            updateLoopToNewSelection(newSelection)
          }, 100)
        }
      }
      
      return newSelection
    })
  }

  const updateLoopToNewSelection = async (newSelection: number[]) => {
    if (newSelection.length === 0 || !isLooping) return
    
    const firstStep = stepInfo[newSelection[0]]
    if (videoRef.current && firstStep) {
      try {
        setLoopStepIndex(newSelection[0])
        await videoRef.current.pauseAsync()
        await videoRef.current.setPositionAsync(firstStep.startSeconds * 1000)
        await videoRef.current.setRateAsync(playbackRate, true)
        setIsPlaying(true)
        await videoRef.current.playAsync()
      } catch (error) {
        console.error('Failed to update loop selection:', error)
      }
    }
  }

  const validateStepSelection = (steps: number[]) => {
    if (steps.length === 0) {
      setIsConsecutive(true)
      setTotalDuration(0)
      setIsValidForRecording(true) // Always allow recording (current step)
      
      // Update segment bounds to current step
      const currentStepData = stepInfo[currentStep]
      if (currentStepData && isSegmentMode) {
        setSegmentStartTime(currentStepData.startSeconds)
        setSegmentEndTime(currentStepData.endSeconds)
      }
      return
    }

    // Check if steps are consecutive
    const sortedSteps = [...steps].sort((a, b) => a - b)
    const isConsecutiveSteps = sortedSteps.every((step, index) => {
      if (index === 0) return true
      return step === sortedSteps[index - 1] + 1
    })

    // Calculate total duration
    const duration = steps.reduce((total, stepIndex) => {
      const step = stepInfo[stepIndex]
      return total + (step ? step.endSeconds - step.startSeconds : 0)
    }, 0)

    setIsConsecutive(isConsecutiveSteps)
    setTotalDuration(duration)
    
    // Always allow recording - validation happens at recording time
    setIsValidForRecording(true)
    
    // Update segment bounds if in Practice Mode and consecutive steps
    if (isSegmentMode && isConsecutiveSteps && steps.length > 0) {
      const firstStep = stepInfo[steps[0]]
      const lastStep = stepInfo[steps[steps.length - 1]]
      if (firstStep && lastStep) {
        setSegmentStartTime(firstStep.startSeconds)
        setSegmentEndTime(lastStep.endSeconds)
      }
    }
  }

  const calculateRecordingSteps = () => {
    // Case 1: No selection - record current step only
      if (selectedSteps.length === 0) {
      const currentStepData = stepInfo[currentStep]
      if (!currentStepData) {
        return { steps: [], duration: 0, isValid: false, error: 'No step data available' }
      }
      
      const duration = currentStepData.endSeconds - currentStepData.startSeconds
      return { 
        steps: [currentStep], 
        duration,
        isValid: true 
      }
    }
    
    // Case 2: Consecutive selection - record exactly what's selected
    if (isConsecutive) {
      if (totalDuration <= 10) {
        return { 
          steps: selectedSteps, 
          duration: totalDuration, 
          isValid: true 
        }
      } else {
        return { 
          steps: selectedSteps, 
          duration: totalDuration, 
          isValid: false,
          error: `Selected segment is ${totalDuration.toFixed(1)}s long. Maximum recording limit is 10 seconds.`,
          canAutoReduce: true
        }
      }
    }
    
    // Case 3: Non-consecutive - ignore selection, record current step only
    const currentStepData = stepInfo[currentStep]
    if (!currentStepData) {
      return { steps: [], duration: 0, isValid: false, error: 'No step data available' }
    }
    
    const duration = currentStepData.endSeconds - currentStepData.startSeconds
    return { 
      steps: [currentStep], 
      duration,
      isValid: true 
    }
  }

  const checkValidationAndShowPopup = () => {
    const recording = calculateRecordingSteps()
    
    if (!recording.isValid) {
      setValidationErrors([recording.error || 'Recording validation failed'])
      setShowValidationPopup(true)
      return false
    }
    
    return true
  }

  const handleReduceSelection = () => {
    if (selectedSteps.length === 0 || !isConsecutive) return
    
    // Calculate which steps to keep to stay under 10 seconds
    let cumulativeDuration = 0
    const stepsToKeep = []
    
    for (const stepIndex of selectedSteps) {
      const step = stepInfo[stepIndex]
      if (!step) continue
      
      const stepDuration = step.endSeconds - step.startSeconds
      if (cumulativeDuration + stepDuration <= 10) {
        stepsToKeep.push(stepIndex)
        cumulativeDuration += stepDuration
      } else {
        break
      }
    }
    
    setSelectedSteps(stepsToKeep)
    setShowValidationPopup(false)
  }

  const handleRecordButtonPress = async () => {
    // Check validation first
    if (!checkValidationAndShowPopup()) {
      return
    }
    
    // Calculate which steps to record
    const recording = calculateRecordingSteps()
    const recordingSteps = recording.steps
    
    if (recordingSteps.length === 0) return
    
    // Update segment bounds based on recording steps
    const firstStep = stepInfo[recordingSteps[0]]
    const lastStep = stepInfo[recordingSteps[recordingSteps.length - 1]]
    
    if (!firstStep || !lastStep) return
    
    // Update segment bounds for recording
    setSegmentStartTime(firstStep.startSeconds)
    setSegmentEndTime(lastStep.endSeconds)
    
    console.log('Mobile recording started:', {
      steps: recordingSteps,
      start: firstStep.startSeconds,
      end: lastStep.endSeconds,
      duration: recording.duration
    })
    
    // Start recording immediately
    handleStartRecording()
  }

  const handleStartRecording = async () => {
    // Check camera availability based on platform
    if (Platform.OS === 'web' && !cameraStream) {
      Alert.alert('Error', 'Camera not available')
      return
    }
    if (Platform.OS !== 'web' && (!mobileCameraPermission || !cameraRef.current)) {
      Alert.alert('Error', 'Camera permission required')
      return
    }
    
    // Calculate segment times from selected steps
    if (selectedSteps.length > 0 && stepInfo.length > 0) {
      const firstStep = stepInfo[selectedSteps[0]]
      const lastStep = stepInfo[selectedSteps[selectedSteps.length - 1]]
      
      if (firstStep && lastStep) {
        setSegmentStartTime(firstStep.startSeconds)
        setSegmentEndTime(lastStep.endSeconds)
        setIsSegmentMode(true)
        // Only set segment playback rate if we're not already in segment mode
        // This preserves any segment speed adjustments the user has made
        if (!isSegmentMode) {
        setSegmentPlaybackRate(playbackRate) // Use current playback rate as default
        }
        
        // Jump to the start of the segment
        if (videoRef.current) {
          videoRef.current.setPositionAsync(firstStep.startSeconds * 1000)
        }
        
        console.log('Segment mode activated:', {
          start: firstStep.startSeconds,
          end: lastStep.endSeconds,
          duration: lastStep.endSeconds - firstStep.startSeconds
        })
      }
    }
    
    try {
      // Clear any existing recording
      setUserRecordingBlob(null)
      setUserRecordingUrl(null)
      setRecordingChunks([])
      
      if (Platform.OS === 'web') {
        // Web recording with MediaRecorder
        const recorder = new MediaRecorder(cameraStream!, {
        mimeType: 'video/webm;codecs=vp9',
        videoBitsPerSecond: 3000000 // 3 Mbps for better quality portrait recording
      })
      
      const chunks: Blob[] = []
      
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data)
        }
      }
      
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' })
        const url = URL.createObjectURL(blob)
        setUserRecordingBlob(blob)
        setUserRecordingUrl(url)
        setRecordingChunks(chunks)
          
          // Set comparison playback rate to match the segment recording rate
          setComparisonPlaybackRate(segmentPlaybackRate)
        
        // Show comparison modal
        setShowComparisonModal(true)
      }
      
      // Start recording
      recorder.start(100) // Collect data every 100ms
      setMediaRecorder(recorder)
      setIsRecording(true)
      setRecordingTime(0)
      
      // Start recording timer
      const timer = setInterval(() => {
        setRecordingTime(prev => prev + 0.1)
      }, 100)
      setRecordingTimer(timer)
      } else {
        // Mobile recording with expo-camera
        setIsRecording(true)
        setRecordingTime(0)
        
        // Start recording timer
        const timer = setInterval(() => {
          setRecordingTime(prev => prev + 0.1)
        }, 100)
        setRecordingTimer(timer)
        
        // Start mobile video recording in background
        setTimeout(async () => {
          try {
            const videoRecording = await cameraRef.current!.recordAsync({
              quality: '720p',
              maxDuration: Math.max(5, (segmentEndTime - segmentStartTime) / segmentPlaybackRate + 1), // Add 1 second buffer
              mute: false,
            })
            
            // Set the recording URL for comparison
            setUserRecordingUrl(videoRecording.uri)
            setComparisonPlaybackRate(segmentPlaybackRate)
            setIsRecording(false)
            
            // Clear timer
            if (recordingTimer) {
              clearInterval(recordingTimer)
              setRecordingTimer(null)
            }
            
            // Show comparison modal
            setShowComparisonModal(true)
          } catch (error) {
            console.error('Mobile recording failed:', error)
            setIsRecording(false)
            if (recordingTimer) {
              clearInterval(recordingTimer)
              setRecordingTimer(null)
            }
          }
        }, 100)
      }
      
      // Start reference video playback
      if (videoRef.current) {
        await videoRef.current.setPositionAsync(segmentStartTime * 1000)
        await videoRef.current.setRateAsync(segmentPlaybackRate, true)
        await videoRef.current.playAsync()
        setIsPlaying(true)
      }
      
      console.log('Recording started for segment:', {
        start: segmentStartTime,
        end: segmentEndTime,
        duration: segmentEndTime - segmentStartTime,
        platform: Platform.OS
      })
      
    } catch (error) {
      console.error('Failed to start recording:', error)
      Alert.alert('Recording Error', 'Failed to start recording. Please try again.')
      setIsRecording(false)
      if (recordingTimer) {
        clearInterval(recordingTimer)
        setRecordingTimer(null)
      }
    }
    
    setShowStepSelectionModal(false)
  }

  const stopRecording = () => {
    if (isRecording) {
      if (Platform.OS === 'web' && mediaRecorder) {
        // Stop web recording
      mediaRecorder.stop()
      } else if (Platform.OS !== 'web' && cameraRef.current) {
        // Stop mobile recording
        cameraRef.current.stopRecording()
      }
      
      setIsRecording(false)
      
      // Stop recording timer
      if (recordingTimer) {
        clearInterval(recordingTimer)
        setRecordingTimer(null)
      }
      
      // Stop reference video
      if (videoRef.current) {
        videoRef.current.pauseAsync()
        setIsPlaying(false)
      }
    }
  }

  const handleRetake = () => {
    // Clear recording data
    setUserRecordingBlob(null)
    setUserRecordingUrl(null)
    setRecordingChunks([])
    setShowComparisonModal(false)
    setRecordingTime(0)
    
    // Reset comparison state
    setIsComparisonPlaying(false)
    setComparisonPlaybackRate(1.0)
    setReferenceVideoRef(null)
    setUserVideoRef(null)
    
    // Clean up blob URL
    if (userRecordingUrl) {
      URL.revokeObjectURL(userRecordingUrl)
    }
  }

  const handleCloseComparison = () => {
    setShowComparisonModal(false)
    
    // Reset comparison state
    setIsComparisonPlaying(false)
    setComparisonPlaybackRate(1.0)
    setReferenceVideoRef(null)
    setUserVideoRef(null)
    
    handleRetake() // Clean up recording data
  }

  // Segment playback control functions
  const handleSegmentPlayPause = async () => {
    if (!isSegmentMode || !videoRef.current) return
    
    try {
      if (isPlaying) {
        await videoRef.current.pauseAsync()
        setIsPlaying(false)
      } else {
        await videoRef.current.setRateAsync(segmentPlaybackRate, true)
        await videoRef.current.playAsync()
        setIsPlaying(true)
      }
    } catch (error) {
      console.error('Segment play/pause error:', error)
    }
  }

  const handleSegmentSpeedChange = () => {
    setShowSegmentSpeedSlider(!showSegmentSpeedSlider)
  }

  const handleSegmentSpeedSliderChange = async (value: number) => {
    setSegmentPlaybackRate(value)
    if (videoRef.current && isPlaying) {
      try {
        await videoRef.current.setRateAsync(value, true)
      } catch (error) {
        console.error('Failed to set segment video rate:', error)
      }
    }
  }

  const checkLoopValidation = () => {
    if (selectedSteps.length === 0) {
      return { valid: true, useCurrentStep: true }
    }
    
    // Check if selected steps are consecutive
    const sortedSteps = [...selectedSteps].sort((a, b) => a - b)
    const isConsecutiveSteps = sortedSteps.every((step, index) => {
      if (index === 0) return true
      return step === sortedSteps[index - 1] + 1
    })
    
    return { valid: isConsecutiveSteps, useCurrentStep: false }
  }

  const handleTogglePracticeMode = () => {
    const newPracticeModeState = !isSegmentMode
    setIsSegmentMode(newPracticeModeState)
    
    if (newPracticeModeState) {
      // Entering Practice Mode - set up segment bounds
      if (selectedSteps.length > 0 && isConsecutive) {
        const firstStep = stepInfo[selectedSteps[0]]
        const lastStep = stepInfo[selectedSteps[selectedSteps.length - 1]]
        if (firstStep && lastStep) {
          setSegmentStartTime(firstStep.startSeconds)
          setSegmentEndTime(lastStep.endSeconds)
        }
      } else {
        // Use current step as segment
        const currentStepData = stepInfo[currentStep]
        if (currentStepData) {
          setSegmentStartTime(currentStepData.startSeconds)
          setSegmentEndTime(currentStepData.endSeconds)
        }
      }
      // Keep segment speed as is
    } else {
      // Exiting Practice Mode - clear segment bounds
    setSegmentStartTime(0)
    setSegmentEndTime(0)
    setShowSegmentSpeedSlider(false)
    
    // Reset to normal playback rate
    if (videoRef.current) {
      videoRef.current.setRateAsync(playbackRate, true)
      }
    }
  }

  // Synchronized playback functions
  const handlePlayBothVideos = async () => {
    if (!referenceVideoRef || !userVideoRef) return
    
    try {
      // Ensure reference video starts at segment start time
      await referenceVideoRef.setPositionAsync(segmentStartTime * 1000)
      
      // Ensure user video starts from the beginning
      await userVideoRef.setPositionAsync(0)
      
      // Set reference video to the comparison rate (matches recording speed)
      // User video should always play at 1.0x (natural speed of user's performance)
      await referenceVideoRef.setRateAsync(comparisonPlaybackRate, true)
      await userVideoRef.setRateAsync(1.0, true)
      
      // Start both videos simultaneously
      await referenceVideoRef.playAsync()
      await userVideoRef.playAsync()
      
      setIsComparisonPlaying(true)
      
      console.log('Started synchronized playback from segment start:', segmentStartTime, 'at rate:', comparisonPlaybackRate)
    } catch (error) {
      console.error('Failed to start synchronized playback:', error)
    }
  }

  const handlePauseBothVideos = async () => {
    if (!referenceVideoRef || !userVideoRef) return
    
    try {
      // Pause both videos
      await referenceVideoRef.pauseAsync()
      await userVideoRef.pauseAsync()
      
      setIsComparisonPlaying(false)
      
      console.log('Paused synchronized playback')
    } catch (error) {
      console.error('Failed to pause synchronized playback:', error)
    }
  }

  const handleComparisonSpeedChange = async (newRate: number) => {
    setComparisonPlaybackRate(newRate)
    
    if (isComparisonPlaying && referenceVideoRef && userVideoRef) {
      try {
        // Only adjust reference video speed - user video stays at 1.0x
        await referenceVideoRef.setRateAsync(newRate, true)
        await userVideoRef.setRateAsync(1.0, true)
      } catch (error) {
        console.error('Failed to change comparison playback rate:', error)
      }
    }
  }

  // Handle reference video status updates for segment looping
  const handleReferenceVideoStatusUpdate = (status: AVPlaybackStatus) => {
    if (status.isLoaded && isComparisonPlaying && referenceVideoRef) {
      const currentTime = (status.positionMillis || 0) / 1000
      const epsilon = 200 // ms window near the end
      
      // If reference video reaches segment end, loop both videos back to start
      if (currentTime >= segmentEndTime - (epsilon / 1000)) {
        // Loop reference video back to segment start
        referenceVideoRef.setStatusAsync({
          positionMillis: segmentStartTime * 1000,
          shouldPlay: true,
          rate: comparisonPlaybackRate,
          shouldCorrectPitch: true,
        }).catch((error) => {
          console.error('Reference video loop failed:', error)
        })
        
        // Loop user video back to start (0 seconds)
        // User video should always play at 1.0x (natural speed)
        if (userVideoRef) {
          userVideoRef.setStatusAsync({
            positionMillis: 0,
            shouldPlay: true,
            rate: 1.0,
            shouldCorrectPitch: true,
          }).catch((error) => {
            console.error('User video loop failed:', error)
          })
        }
      }
    }
  }

  // Handle user video status updates for synchronization
  const handleUserVideoStatusUpdate = (status: AVPlaybackStatus) => {
    if (status.isLoaded && isComparisonPlaying && userVideoRef) {
      // If user video reaches the end, loop it back to start
      if (status.didJustFinish) {
        userVideoRef.setStatusAsync({
          positionMillis: 0,
          shouldPlay: true,
          rate: 1.0,
          shouldCorrectPitch: true,
        }).catch((error) => {
          console.error('User video loop failed:', error)
        })
      }
    }
  }

  // Auto-stop recording when segment ends
  useEffect(() => {
    if (isRecording && isSegmentMode) {
      const segmentDuration = segmentEndTime - segmentStartTime
      // Adjust recording duration based on segment playback rate
      // If segment is slowed down (e.g., 0.5x), recording should take twice as long
      const adjustedDuration = segmentDuration / segmentPlaybackRate
      if (recordingTime >= adjustedDuration) {
        stopRecording()
      }
    }
  }, [recordingTime, isRecording, isSegmentMode, segmentStartTime, segmentEndTime, segmentPlaybackRate])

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
      
      // Enable looping for the selected step
      setIsLooping(true)
      setLoopStepIndex(stepIndex)
      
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
          
          console.log(`🎬 Step ${step.stepNumber} selected - playing and looping automatically`)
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
            
            // Auto-select the currently playing step (only when not in segment mode or recording)
            if (!isSegmentMode && !isRecording && !isLooping) {
              setSelectedSteps([idx])
            }
          }
        }

        // Handle step looping (works in both Normal and Practice modes)
        if (isLoopingRef.current && loopStepIndexRef.current !== null) {
          if (selectedSteps.length > 0 && selectedSteps.includes(loopStepIndexRef.current)) {
            // Loop the selected segment
            const firstStep = stepInfo[selectedSteps[0]]
            const lastStep = stepInfo[selectedSteps[selectedSteps.length - 1]]
            
            if (firstStep && lastStep && typeof status.positionMillis === 'number') {
            const posMs = status.positionMillis
              const startMs = firstStep.startSeconds * 1000
              const endMs = lastStep.endSeconds * 1000
              const epsilon = 120 // ms window near the end

              // Reset the loop gate shortly after we re-enter the segment start
            if (hasJustLoopedRef.current && posMs < startMs + 2 * epsilon) {
              hasJustLoopedRef.current = false
            }

              // When at or past the end of the selected segment and not just looped, jump back to start
            if (!hasJustLoopedRef.current && posMs >= endMs - epsilon) {
              hasJustLoopedRef.current = true
                const currentRate = isSegmentMode ? segmentPlaybackRate : playbackRateRef.current
              videoRef.current?.setStatusAsync({
                positionMillis: startMs,
                shouldPlay: true,
                  rate: currentRate,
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
          } else {
            // Loop single step (fallback or when no steps selected)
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
                const currentRate = isSegmentMode ? segmentPlaybackRate : playbackRateRef.current
            videoRef.current?.setStatusAsync({
              positionMillis: startMs,
              shouldPlay: true,
                  rate: currentRate,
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
        }

        // Note: Removed separate segment mode looping - now handled by unified loop system above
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

    const isSmallScreen = Dimensions.get('window').width < 400
    const timelineHeight = isSmallScreen ? 25 : 35

    return (
      <View style={{
        height: timelineHeight,
        backgroundColor: theme.colors.background,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        paddingHorizontal: 16,
        paddingVertical: isSmallScreen ? 0 : 0,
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

    const screenWidth = Dimensions.get('window').width
    const isSmallScreen = screenWidth < 400
    const stepSize = isSmallScreen ? 32 : 36 // Slightly larger for better touch targets
    const gap = isSmallScreen ? 8 : 12 // Comfortable gap between steps
    const padding = isSmallScreen ? 16 : 20 // Padding for the scrollable area

    return (
      <View style={{
        height: isSmallScreen ? 55 : 75, // Reduced height to match new calculations
        backgroundColor: theme.colors.background,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        paddingVertical: isSmallScreen ? 8 : 12,
        width: '100%',
        overflow: 'hidden',
      }}>
        <ScrollView 
          ref={scrollViewRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: padding,
            alignItems: 'center',
            gap: gap,
          }}
          style={{
            flex: 1,
          }}
          bounces={true}
          decelerationRate="fast"
          snapToInterval={stepSize + gap} // Snap to each step
          snapToAlignment="center"
        >
          {stepInfo.map((step, index) => {
            const isActive = index === currentStep
            const isSelected = selectedSteps.includes(index)
            
            return (
              <TouchableOpacity
                key={index}
                onPress={() => handleStepSelect(index)}
                style={{
                  width: stepSize,
                  height: stepSize,
                  borderRadius: stepSize / 2,
                  backgroundColor: isSelected 
                    ? theme.colors.tint 
                    : isActive 
                      ? theme.colors.tint + '80' 
                      : theme.colors.background,
                  borderWidth: 2,
                  borderColor: isSelected 
                    ? theme.colors.tint 
                    : isActive 
                      ? theme.colors.tint 
                      : theme.colors.tint,
                  justifyContent: 'center',
                  alignItems: 'center',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.2,
                  shadowRadius: 2,
                  elevation: 2,
                  flexShrink: 0,
                  position: 'relative',
                }}
              >
                <Text style={{
                  color: isSelected || isActive ? theme.colors.palette.neutral100 : theme.colors.tint,
                  fontSize: isSmallScreen ? 12 : 14,
                  fontWeight: 'bold',
                }}>
                  {index + 1}
                </Text>
                
                {/* Selection indicator */}
                {isSelected && (
                  <View style={{
                    position: 'absolute',
                    top: -3,
                    right: -3,
                    backgroundColor: theme.colors.success,
                    borderRadius: 8,
                    width: 16,
                    height: 16,
                    justifyContent: 'center',
                    alignItems: 'center',
                    borderWidth: 2,
                    borderColor: 'white',
                  }}>
                    <MaterialIcons name="check" size={10} color="white" />
                  </View>
                )}
              </TouchableOpacity>
            )
          })}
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
    
    // Optimize reserved space for smaller screens
    const isSmallScreen = screenWidth < 400 // iPhone SE and similar small devices
    const headerHeight = isSmallScreen ? 45 : 55 // Further reduced header height
    const videoControlsHeight = isSmallScreen ? 45 : 55 // Further reduced controls height
    const timelineHeight = isSmallScreen ? 25 : 35 // Further reduced timeline height
    const stepDotsHeight = isSmallScreen ? 55 : 75 // Slightly reduced step dots height
    const reservedSpace = headerHeight + videoControlsHeight + timelineHeight + stepDotsHeight
    
    // Calculate available space
    const availableWidth = screenWidth
    const availableHeight = screenHeight - reservedSpace
    const minVideoHeight = isSmallScreen ? screenHeight * 0.65 : screenHeight * 0.55 // Even higher minimum to reduce black space
    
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
      
      // Ensure minimum height (higher for small screens to reduce black space)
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
          paddingHorizontal: screenWidth < 400 ? 12 : 16,
          paddingVertical: screenWidth < 400 ? 8 : 12,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border,
          backgroundColor: theme.colors.background,
          zIndex: 100,
          paddingTop:20,
          paddingBottom:20,
        }}>
          <TouchableOpacity onPress={handleBackPress} style={{ marginRight: 16 }}>
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={{ color: theme.colors.text, fontSize: screenWidth < 400 ? 16 : 18, fontWeight: 'bold', flex: 1, paddingLeft:20 }}>
            {breakdownData.title}
          </Text>
        </View>

        {/* Main Content Area - Video + Controls */}
        <View style={{ 
          flex: 1, 
          flexDirection: 'column',
          alignItems: 'center', // Center the video container
          overflow: 'hidden',
          // Prevent content from overflowing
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
            minHeight: screenWidth < 400 ? 280 : 320, // Increased minimum height to reduce black space
          }}>
          
          {/* Gradient Overlay for Step Info */}
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: isSegmentMode ? 60 : 60,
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
              backgroundColor: isSegmentMode ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.3)',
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
                  {isSegmentMode ? 'Steps Selected' : currentStepData?.stepName}
                </Text>
                <Text style={{ 
                  color: 'rgba(255,255,255,0.8)', 
                  fontSize: 14,
                  textShadowColor: 'rgba(0,0,0,0.8)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2,
                }}>
                  {isSegmentMode 
                    ? `${formatTime(segmentStartTime)} - ${formatTime(segmentEndTime)}`
                    : currentStepData && `${formatTime(currentStepData.startSeconds)} - ${formatTime(currentStepData.endSeconds)}`
                  }
                </Text>
              </View>
              
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {/* Commented out Practice/Normal button */}
                  {/* <TouchableOpacity 
                  onPress={handleTogglePracticeMode}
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
                  <MaterialIcons name={isSegmentMode ? "visibility" : "play-circle-filled"} size={16} color="white" />
                    <Text style={{ 
                      color: 'white', 
                      fontSize: 12, 
                      fontWeight: '600',
                      marginLeft: 4,
                      textShadowColor: 'rgba(0,0,0,0.8)',
                      textShadowOffset: { width: 0, height: 1 },
                      textShadowRadius: 2,
                    }}>
                    {isSegmentMode ? 'Practice' : 'Normal'}
                    </Text>
                  </TouchableOpacity> */}
                  
                  {/* See all steps button moved here */}
                  <TouchableOpacity 
                    onPress={handleStepListToggle}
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
                    <MaterialIcons 
                      name={showStepList ? "expand-less" : "expand-more"} 
                      size={16} 
                      color="white" 
                    />
                    <Text style={{ 
                      color: 'white', 
                      fontSize: 12, 
                      fontWeight: '600',
                      marginLeft: 4,
                      textShadowColor: 'rgba(0,0,0,0.8)',
                      textShadowOffset: { width: 0, height: 1 },
                      textShadowRadius: 2,
                    }}>
                      See all steps
                    </Text>
                  </TouchableOpacity>
                
                {/* <TouchableOpacity 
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
                </TouchableOpacity> */}
              </View>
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
              backgroundColor: '#000',
              marginTop:20,
              marginLeft:20,
              transform: [
                { scaleX: isMirrored ? -1 : 1 },
              ],
            }}
            resizeMode={ResizeMode.COVER}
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
              
              {/* Speed Chips */}
              <View style={{
                flexDirection: 'row',
                gap: 8,
                marginBottom: 12,
                justifyContent: 'space-between',
              }}>
                {[0.3, 0.5, 1.0, 1.5, 2.0].map((speed) => (
                  <TouchableOpacity
                    key={speed}
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderRadius: 6,
                      paddingVertical: 8,
                      paddingHorizontal: 4,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: Math.abs(playbackRate - speed) < 0.01 
                        ? theme.colors.tint 
                        : 'transparent',
                      borderColor: theme.colors.tint,
                    }}
                    onPress={() => handleSpeedSliderChange(speed)}
                  >
                    <Text style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: Math.abs(playbackRate - speed) < 0.01 
                        ? 'white' 
                        : theme.colors.tint
                    }}>
                      {speed}x
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: 8,
              }}>
                <Text style={{ color: 'white', fontSize: 12, marginRight: 8 }}>
                  0.3x
                </Text>
                <Slider
                  style={{ flex: 1, height: 40 }}
                  minimumValue={0.3}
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

          {/* Segment Speed Slider Overlay */}
          {showSegmentSpeedSlider && isSegmentMode && (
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
                  Segment Speed
                </Text>
                <TouchableOpacity onPress={() => setShowSegmentSpeedSlider(false)}>
                  <MaterialIcons name="close" size={24} color="white" />
                </TouchableOpacity>
              </View>
              
              {/* Speed Chips */}
              <View style={{
                flexDirection: 'row',
                gap: 8,
                marginBottom: 12,
                justifyContent: 'space-between',
              }}>
                {[0.3, 0.5, 1.0, 1.5, 2.0].map((speed) => (
                  <TouchableOpacity
                    key={speed}
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderRadius: 6,
                      paddingVertical: 8,
                      paddingHorizontal: 4,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: Math.abs(segmentPlaybackRate - speed) < 0.01 
                        ? theme.colors.tint 
                        : 'transparent',
                      borderColor: theme.colors.tint,
                    }}
                    onPress={() => handleSegmentSpeedSliderChange(speed)}
                  >
                    <Text style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: Math.abs(segmentPlaybackRate - speed) < 0.01 
                        ? 'white' 
                        : theme.colors.tint
                    }}>
                      {speed}x
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: 8,
              }}>
                <Text style={{ color: 'white', fontSize: 12, marginRight: 8 }}>
                  0.3x
                </Text>
                <Slider
                  style={{ flex: 1, height: 40 }}
                  minimumValue={0.3}
                  maximumValue={2.0}
                  value={segmentPlaybackRate}
                  onValueChange={handleSegmentSpeedSliderChange}
                  minimumTrackTintColor={theme.colors.tint}
                  maximumTrackTintColor="rgba(255,255,255,0.3)"
                  thumbTintColor={theme.colors.tint}
                />
                <Text style={{ color: 'white', fontSize: 12, marginLeft: 8 }}>
                  2.0x
                </Text>
              </View>
              
              <Text style={{ color: 'white', fontSize: 14, textAlign: 'center' }}>
                {segmentPlaybackRate.toFixed(2)}x
              </Text>
            </View>
          )}
          
          {/* Recording Overlay */}
          {isRecording && (
            <View style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.7)',
              zIndex: 20,
            }}>
              {/* Camera Preview - Positioned on the right side */}
              <View style={{
                position: 'absolute',
                top: 20,
                right: 20,
                width: 120,
                height: 160, // Portrait aspect ratio for mobile
                borderRadius: 12,
                overflow: 'hidden',
                backgroundColor: '#000',
                borderWidth: 2,
                borderColor: 'rgba(255,255,255,0.3)',
              }}>
                                  {Platform.OS === 'web' && cameraStream && (
                    <video
                      autoPlay
                      playsInline
                      muted
                      style={{
                        width: '100%',
                        height: '100%',
                      objectFit: 'cover', // Cover to maintain aspect ratio
                      }}
                      ref={(ref) => {
                        if (ref) {
                          ref.srcObject = cameraStream
                        }
                      }}
                    />
                  )}
                {Platform.OS !== 'web' && mobileCameraPermission && (
                  <Camera
                    style={{
                      width: '100%',
                      height: '100%',
                    }}
                    type={mobileCameraType}
                    ref={cameraRef}
                  />
                )}
                {Platform.OS !== 'web' && !mobileCameraPermission && (
                  <View style={{
                    flex: 1,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}>
                    <MaterialIcons name="videocam-off" size={24} color="white" />
                    <Text style={{ color: 'white', fontSize: 10, marginTop: 4, textAlign: 'center' }}>
                      Camera Permission Required
                    </Text>
                  </View>
                  )}
              </View>
              
              {/* Recording Timer - Positioned on the right side */}
              <View style={{
                position: 'absolute',
                top: 130,
                right: 20,
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: 'rgba(255,0,0,0.8)',
                borderRadius: 20,
                paddingHorizontal: 16,
                paddingVertical: 8,
              }}>
                <MaterialIcons name="fiber-manual-record" size={20} color="white" />
                <Text style={{
                  color: 'white',
                  fontSize: 18,
                  fontWeight: 'bold',
                  marginLeft: 8,
                }}>
                  {formatTime(recordingTime)}
                </Text>
              </View>
              
              {/* Stop Recording Button - Positioned on the right side */}
              <TouchableOpacity
                onPress={stopRecording}
                style={{
                  position: 'absolute',
                  top: 180,
                  right: 20,
                  backgroundColor: 'red',
                  borderRadius: 30,
                  width: 60,
                  height: 60,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <MaterialIcons name="stop" size={32} color="white" />
              </TouchableOpacity>
            </View>
          )}

          {/* Video Controls Overlay */}
          <View style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: 'rgba(0,0,0,0.4)',
            padding: screenWidth < 400 ? 2 : 4, // Reduced padding for small screens
            flexDirection: 'row',
            justifyContent: 'space-around',
            alignItems: 'center',
          }}>
            <TouchableOpacity onPress={isSegmentMode ? handleSegmentPlayPause : handlePlayPause} style={styles.controlButton}>
              <MaterialIcons 
                name={isPlaying ? "pause" : "play-arrow"} 
                size={screenWidth < 400 ? 28 : 32} 
                color="white" 
              />
              <Text style={styles.controlButtonText}>Play</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={isSegmentMode ? handleSegmentSpeedChange : handleSpeedChange} style={styles.controlButton}>
              <MaterialIcons 
                name="speed" 
                size={screenWidth < 400 ? 20 : 24} 
                color={(isSegmentMode ? showSegmentSpeedSlider : showSpeedSlider) ? theme.colors.tint : "white"} 
              />
              <Text style={styles.controlButtonText}>Speed</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleMirrorToggle} style={styles.controlButton}>
              <MaterialIcons 
                name="flip" 
                size={screenWidth < 400 ? 20 : 24} 
                color={isMirrored ? theme.colors.tint : "white"} 
              />
              <Text style={styles.controlButtonText}>Mirror</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleMuteToggle} style={styles.controlButton}>
              <MaterialIcons 
                name={isMuted ? "volume-off" : "volume-up"} 
                size={screenWidth < 400 ? 20 : 24} 
                color="white" 
              />
              <Text style={styles.controlButtonText}>Mute</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={async () => {
              const newLoopingState = !isLooping
              
              if (newLoopingState) {
                // Check validation when turning on looping
                const validation = checkLoopValidation()
                
                if (!validation.valid) {
                  // Show validation popup for non-consecutive steps
                  setShowLoopValidationPopup(true)
                  return
                }
                
                setIsLooping(true)
                
                if (validation.useCurrentStep) {
                  // No steps selected, loop current step
                const currentStepData = stepInfo[currentStep]
                if (videoRef.current && currentStepData) {
                  try {
                    setLoopStepIndex(currentStep)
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
                  // Loop selected consecutive steps
                  const firstStep = stepInfo[selectedSteps[0]]
                  const lastStep = stepInfo[selectedSteps[selectedSteps.length - 1]]
                  
                  if (videoRef.current && firstStep && lastStep) {
                    try {
                      // Set loop to cover the entire selected segment
                      setLoopStepIndex(selectedSteps[0]) // Use first step as reference
                      await videoRef.current.pauseAsync()
                      await videoRef.current.setPositionAsync(firstStep.startSeconds * 1000)
                      await videoRef.current.setRateAsync(playbackRate, true)
                      setIsPlaying(true)
                      await videoRef.current.playAsync()
                    } catch (error) {
                      console.error('Loop start error:', error)
                      setIsLooping(false)
                      setLoopStepIndex(null)
                    }
                  }
                }
              } else {
                // Turn off looping
                setIsLooping(false)
                setLoopStepIndex(null)
              }
            }} style={styles.controlButton}>
              <MaterialIcons 
                name="repeat" 
                size={screenWidth < 400 ? 20 : 24} 
                color={isLooping ? theme.colors.tint : "white"} 
              />
              <Text style={styles.controlButtonText}>Loop</Text>
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleRecordButtonPress} style={styles.controlButton}>
              <MaterialIcons 
                name="fiber-manual-record" 
                size={screenWidth < 400 ? 20 : 24} 
                color={isValidForRecording ? theme.colors.tint : "rgba(255,255,255,0.6)"} 
              />
              <Text style={[styles.controlButtonText, { 
                color: isValidForRecording ? "white" : "rgba(255,255,255,0.6)" 
              }]}>Record</Text>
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
            
            {/* See All Steps Button - Commented out, moved to header */}
            {/* <View style={{
              paddingHorizontal: 16,
              paddingVertical: 12,
              backgroundColor: theme.colors.background,
              borderTopWidth: 1,
              borderTopColor: theme.colors.border,
            }}>
              <TouchableOpacity 
                onPress={handleStepListToggle}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: theme.colors.tint,
                  borderRadius: 12,
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  position: 'relative',
                }}
              >
                <MaterialIcons 
                  name={showStepList ? "expand-less" : "expand-more"} 
                  size={20} 
                  color={theme.colors.palette.neutral100} 
                />
                <Text style={{
                  color: theme.colors.palette.neutral100,
                  fontSize: 14,
                  fontWeight: '600',
                  marginLeft: 8,
                }}>
                  See all steps
                </Text> */}
                
                {/* Selection indicator */}
                {/* {selectedSteps.length > 0 && (
                  <View style={{
                    position: 'absolute',
                    top: -4,
                    right: -4,
                    backgroundColor: isValidForRecording ? theme.colors.success : theme.colors.error,
                    borderRadius: 10,
                    minWidth: 20,
                    height: 20,
                    justifyContent: 'center',
                    alignItems: 'center',
                    paddingHorizontal: 6,
                  }}>
                    <Text style={{ 
                      color: 'white', 
                      fontSize: 10, 
                      fontWeight: 'bold' 
                    }}>
                      {selectedSteps.length}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View> */}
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
              resizeMode={ResizeMode.COVER}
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
                
                if (newLoopingState) {
                  // Check validation when turning on looping
                  const validation = checkLoopValidation()
                  
                  if (!validation.valid) {
                    // Show validation popup for non-consecutive steps
                    setShowLoopValidationPopup(true)
                    return
                  }
                  
                  setIsLooping(true)
                  
                  if (validation.useCurrentStep) {
                    // No steps selected, loop current step
                  const currentStepData = stepInfo[currentStep]
                  if (videoRef.current && currentStepData) {
                    try {
                      setLoopStepIndex(currentStep)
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
                    // Loop selected consecutive steps
                    const firstStep = stepInfo[selectedSteps[0]]
                    const lastStep = stepInfo[selectedSteps[selectedSteps.length - 1]]
                    
                    if (videoRef.current && firstStep && lastStep) {
                      try {
                        // Set loop to cover the entire selected segment
                        setLoopStepIndex(selectedSteps[0]) // Use first step as reference
                        await videoRef.current.pauseAsync()
                        await videoRef.current.setPositionAsync(firstStep.startSeconds * 1000)
                        await videoRef.current.setRateAsync(playbackRate, true)
                        setIsPlaying(true)
                        await videoRef.current.playAsync()
                      } catch (error) {
                        console.error('Loop start error:', error)
                        setIsLooping(false)
                        setLoopStepIndex(null)
                      }
                    }
                  }
                } else {
                  // Turn off looping
                  setIsLooping(false)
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

        {/* Loop Validation Popup */}
        {showLoopValidationPopup && (
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
            padding: 16,
          }}>
            <View style={{
              backgroundColor: theme.colors.background,
              borderRadius: 12,
              width: '100%',
              maxWidth: 320,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.25,
              shadowRadius: 8,
              elevation: 8,
            }}>
              {/* Popup Header */}
              <View style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingHorizontal: 16,
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.border,
              }}>
                <Text style={{
                  color: theme.colors.text,
                  fontSize: 18,
                  fontWeight: '700',
                  flex: 1,
                }}>
                  Loop Requires Consecutive Steps
                </Text>
                <TouchableOpacity
                  style={{ padding: 2 }}
                  onPress={() => setShowLoopValidationPopup(false)}
                >
                  <MaterialIcons name="close" size={20} color={theme.colors.text} />
                </TouchableOpacity>
              </View>

              {/* Popup Content */}
              <View style={{
                paddingHorizontal: 16,
                paddingVertical: 12,
                alignItems: 'center',
              }}>
                <View style={{
                  alignItems: 'center',
                  marginBottom: 12,
                }}>
                  <View style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: theme.colors.tint + '15',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}>
                    <MaterialIcons name="repeat" size={24} color={theme.colors.tint} />
                  </View>
                  <Text style={{
                    color: theme.colors.text,
                    fontSize: 16,
                    fontWeight: '700',
                    marginBottom: 4,
                    textAlign: 'center',
                  }}>
                    Loop Selected Steps
                  </Text>
                  <Text style={{
                    color: theme.colors.textDim,
                    fontSize: 12,
                    textAlign: 'center',
                    lineHeight: 16,
                  }}>
                    Loop works with consecutive steps only
                  </Text>
                </View>
                
                <View style={{
                  width: '100%',
                  marginTop: 8,
                  paddingTop: 8,
                  borderTopWidth: 1,
                  borderTopColor: theme.colors.border,
                }}>
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    backgroundColor: theme.colors.error + '10',
                    borderColor: theme.colors.error + '30',
                    borderWidth: 1,
                    borderRadius: 6,
                  }}>
                    <MaterialIcons name="info" size={14} color={theme.colors.error} />
                    <Text style={{
                      color: theme.colors.text,
                      fontSize: 11,
                      flex: 1,
                      lineHeight: 14,
                    }}>
                      Please select consecutive steps to enable looping. Non-consecutive steps cannot be looped together.
                    </Text>
                  </View>
                </View>
              </View>

              {/* Popup Footer */}
              <View style={{
                paddingHorizontal: 16,
                paddingVertical: 12,
                borderTopWidth: 1,
                borderTopColor: theme.colors.border,
                alignItems: 'center',
              }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.colors.tint,
                    borderColor: theme.colors.tint,
                    borderWidth: 1,
                    borderRadius: 10,
                    paddingVertical: 12,
                    paddingHorizontal: 24,
                    minWidth: 100,
                    alignItems: 'center',
                  }}
                  onPress={() => setShowLoopValidationPopup(false)}
                >
                  <Text style={{
                    color: theme.colors.palette.neutral100,
                    fontWeight: '700',
                    fontSize: 14,
                  }}>
                    Got it!
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Validation Popup */}
        {showValidationPopup && (
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
            padding: 16,
          }}>
            <View style={{
              backgroundColor: theme.colors.background,
              borderRadius: 12,
              width: '100%',
              maxWidth: 320,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.25,
              shadowRadius: 8,
              elevation: 8,
            }}>
              {/* Popup Header */}
              <View style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingHorizontal: 16,
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.border,
              }}>
                <Text style={{
                  color: theme.colors.text,
                  fontSize: 18,
                  fontWeight: '700',
                  flex: 1,
                }}>
                  Let's Practice!
                </Text>
                <TouchableOpacity
                  style={{ padding: 2 }}
                  onPress={() => setShowValidationPopup(false)}
                >
                  <MaterialIcons name="close" size={20} color={theme.colors.text} />
                </TouchableOpacity>
              </View>

              {/* Popup Content */}
              <View style={{
                paddingHorizontal: 16,
                paddingVertical: 12,
                alignItems: 'center',
              }}>
                <View style={{
                  alignItems: 'center',
                  marginBottom: 12,
                }}>
                  <View style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: theme.colors.tint + '15',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}>
                    <MaterialIcons name="school" size={24} color={theme.colors.tint} />
                  </View>
                  <Text style={{
                    color: theme.colors.text,
                    fontSize: 16,
                    fontWeight: '700',
                    marginBottom: 4,
                    textAlign: 'center',
                  }}>
                    Master Your Moves
                  </Text>
                  <Text style={{
                    color: theme.colors.textDim,
                    fontSize: 12,
                    textAlign: 'center',
                    lineHeight: 16,
                  }}>
                    Professional dance practice with AI coaching
                  </Text>
                </View>
                
                <View style={{
                  flexDirection: 'row',
                  justifyContent: 'space-around',
                  width: '100%',
                  marginBottom: 12,
                  paddingHorizontal: 8,
                }}>
                  <View style={{
                    alignItems: 'center',
                    flex: 1,
                    paddingVertical: 6,
                  }}>
                    <View style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: theme.colors.tint + '20',
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}>
                      <MaterialIcons name="checklist" size={14} color={theme.colors.tint} />
                    </View>
                    <Text style={{
                      color: theme.colors.text,
                      fontSize: 11,
                      fontWeight: '600',
                      marginBottom: 1,
                      textAlign: 'center',
                    }}>
                      Select
                    </Text>
                    <Text style={{
                      color: theme.colors.textDim,
                      fontSize: 9,
                      textAlign: 'center',
                    }}>
                      Any length
                    </Text>
                  </View>
                  
                  <View style={{
                    alignItems: 'center',
                    flex: 1,
                    paddingVertical: 6,
                  }}>
                    <View style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: theme.colors.tint + '20',
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}>
                      <MaterialIcons name="videocam" size={14} color={theme.colors.tint} />
                    </View>
                    <Text style={{
                      color: theme.colors.text,
                      fontSize: 11,
                      fontWeight: '600',
                      marginBottom: 1,
                      textAlign: 'center',
                    }}>
                      Record
                    </Text>
                    <Text style={{
                      color: theme.colors.textDim,
                      fontSize: 9,
                      textAlign: 'center',
                    }}>
                      Practice
                    </Text>
                  </View>
                  
                  <View style={{
                    alignItems: 'center',
                    flex: 1,
                    paddingVertical: 6,
                  }}>
                    <View style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: theme.colors.tint + '20',
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}>
                      <MaterialIcons name="analytics" size={14} color={theme.colors.tint} />
                    </View>
                    <Text style={{
                      color: theme.colors.text,
                      fontSize: 11,
                      fontWeight: '600',
                      marginBottom: 1,
                      textAlign: 'center',
                    }}>
                      Feedback
                    </Text>
                    <Text style={{
                      color: theme.colors.textDim,
                      fontSize: 9,
                      textAlign: 'center',
                    }}>
                      AI coach
                    </Text>
                  </View>
                </View>
                
                {validationErrors.length > 0 && (
                  <View style={{
                    width: '100%',
                    marginTop: 8,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: theme.colors.border,
                  }}>
                    <View style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      backgroundColor: theme.colors.error + '10',
                      borderColor: theme.colors.error + '30',
                      borderWidth: 1,
                      borderRadius: 6,
                    }}>
                      <MaterialIcons name="info" size={14} color={theme.colors.error} />
                      <Text style={{
                        color: theme.colors.text,
                        fontSize: 11,
                        flex: 1,
                        lineHeight: 14,
                      }}>
                        {validationErrors[0]}
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              {/* Popup Footer */}
              <View style={{
                paddingHorizontal: 16,
                paddingVertical: 12,
                borderTopWidth: 1,
                borderTopColor: theme.colors.border,
                alignItems: 'center',
              }}>
                {validationErrors[0]?.includes('Maximum recording limit is 10 seconds') ? (
                  <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
                    <TouchableOpacity
                      style={{
                        backgroundColor: theme.colors.background,
                        borderColor: theme.colors.border,
                        borderWidth: 1,
                        borderRadius: 10,
                        paddingVertical: 10,
                        paddingHorizontal: 16,
                        flex: 1,
                        alignItems: 'center',
                      }}
                      onPress={() => setShowValidationPopup(false)}
                    >
                      <Text style={{
                        color: theme.colors.text,
                        fontWeight: '600',
                        fontSize: 13,
                      }}>
                        Cancel
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{
                        backgroundColor: theme.colors.tint,
                        borderColor: theme.colors.tint,
                        borderWidth: 1,
                        borderRadius: 10,
                        paddingVertical: 10,
                        paddingHorizontal: 16,
                        flex: 1,
                        alignItems: 'center',
                      }}
                      onPress={handleReduceSelection}
                    >
                      <Text style={{
                        color: theme.colors.palette.neutral100,
                        fontWeight: '700',
                        fontSize: 13,
                      }}>
                        Reduce to 10s
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={{
                      backgroundColor: theme.colors.tint,
                      borderColor: theme.colors.tint,
                      borderWidth: 1,
                      borderRadius: 10,
                      paddingVertical: 12,
                      paddingHorizontal: 24,
                      minWidth: 100,
                      alignItems: 'center',
                    }}
                    onPress={() => setShowValidationPopup(false)}
                  >
                    <Text style={{
                      color: theme.colors.palette.neutral100,
                      fontWeight: '700',
                      fontSize: 14,
                    }}>
                      Got it!
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        )}

        {/* Step Selection Modal (Phase 1) */}
        {showStepSelectionModal && (
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
            padding: 20,
          }}>
            <View style={{
              backgroundColor: theme.colors.background,
              borderRadius: 16,
              padding: 24,
              width: '100%',
              maxWidth: 400,
              maxHeight: '80%',
            }}>
              {/* Modal Header */}
              <View style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 20,
              }}>
                <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: 'bold' }}>
                  Select Steps to Practice
                </Text>
                <TouchableOpacity onPress={() => setShowStepSelectionModal(false)}>
                  <MaterialIcons name="close" size={24} color={theme.colors.text} />
                </TouchableOpacity>
              </View>

              {/* Selection Status */}
              <View style={{
                backgroundColor: theme.colors.palette.neutral100,
                borderRadius: 12,
                padding: 16,
                marginBottom: 20,
              }}>
                <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: '600', marginBottom: 8 }}>
                  Selection Status
                </Text>
                <Text style={{ color: theme.colors.text, fontSize: 14, marginBottom: 4 }}>
                  {selectedSteps.length} steps selected ({totalDuration.toFixed(1)}s total)
                </Text>
                {!isConsecutive && (
                  <Text style={{ color: theme.colors.error, fontSize: 12, marginTop: 4 }}>
                    ⚠️ Please select consecutive steps only
                  </Text>
                )}
                {totalDuration < 5 && selectedSteps.length > 0 && (
                  <Text style={{ color: theme.colors.error, fontSize: 12, marginTop: 4 }}>
                    ⚠️ Minimum 5 seconds required (currently {totalDuration.toFixed(1)}s)
                  </Text>
                )}
                {isValidForRecording && (
                  <Text style={{ color: theme.colors.success, fontSize: 12, marginTop: 4 }}>
                    ✅ Ready to record!
                  </Text>
                )}
              </View>

              {/* Steps List with Checkboxes */}
              <ScrollView style={{ maxHeight: 300 }}>
                {stepInfo.map((step, index) => {
                  const isSelected = selectedSteps.includes(index)
                  const isActive = index === currentStep
                  
                  return (
                    <TouchableOpacity
                      key={index}
                      onPress={() => handleStepToggle(index)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 12,
                        paddingHorizontal: 16,
                        backgroundColor: isSelected ? theme.colors.tint + '20' : 'transparent',
                        borderRadius: 8,
                        marginBottom: 8,
                        borderWidth: 1,
                        borderColor: isSelected ? theme.colors.tint : theme.colors.border,
                      }}
                    >
                      {/* Checkbox */}
                      <View style={{
                        width: 20,
                        height: 20,
                        borderRadius: 4,
                        borderWidth: 2,
                        borderColor: isSelected ? theme.colors.tint : theme.colors.border,
                        backgroundColor: isSelected ? theme.colors.tint : 'transparent',
                        marginRight: 12,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}>
                        {isSelected && (
                          <MaterialIcons name="check" size={14} color={theme.colors.palette.neutral100} />
                        )}
                      </View>

                      {/* Step Info */}
                      <View style={{ flex: 1 }}>
                        <Text style={{ 
                          color: isSelected ? theme.colors.tint : theme.colors.text, 
                          fontWeight: isSelected ? 'bold' : 'normal',
                          fontSize: 16,
                        }}>
                          {step.stepName}
                        </Text>
                        <Text style={{ color: theme.colors.textDim, fontSize: 12 }}>
                          {formatTime(step.startSeconds)} - {formatTime(step.endSeconds)}
                        </Text>
                      </View>

                      {/* Current Step Indicator */}
                      {isActive && (
                        <View style={{
                          backgroundColor: theme.colors.tint,
                          borderRadius: 12,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                        }}>
                          <Text style={{ color: theme.colors.palette.neutral100, fontSize: 10, fontWeight: 'bold' }}>
                            NOW
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>

              {/* Action Buttons */}
              <View style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                marginTop: 20,
                gap: 12,
              }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    backgroundColor: theme.colors.background,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    borderRadius: 12,
                    paddingVertical: 12,
                    alignItems: 'center',
                  }}
                  onPress={() => setShowStepSelectionModal(false)}
                >
                  <Text style={{ color: theme.colors.text, fontWeight: '600' }}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={{
                    flex: 1,
                    backgroundColor: isValidForRecording ? theme.colors.tint : theme.colors.border,
                    borderRadius: 12,
                    paddingVertical: 12,
                    alignItems: 'center',
                  }}
                  onPress={handleStartRecording}
                  disabled={!isValidForRecording}
                >
                  <Text style={{ 
                    color: isValidForRecording ? theme.colors.palette.neutral100 : theme.colors.textDim, 
                    fontWeight: '600' 
                  }}>
                    Start Recording
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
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
            maxHeight: '70%',
            zIndex: 200,
          }}>
            {/* Header with handle and close button */}
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingHorizontal: 16,
              paddingTop: 8,
              paddingBottom: 16,
            }}>
              {/* Drag handle */}
            <View style={{
              width: 40,
              height: 4,
              backgroundColor: theme.colors.border,
              borderRadius: 2,
              alignSelf: 'center',
                flex: 1,
              }} />
              
              {/* Close button */}
              <TouchableOpacity
                onPress={() => setShowStepList(false)}
                style={{
                  padding: 8,
                  borderRadius: 20,
                  backgroundColor: theme.colors.palette.neutral100,
                  marginLeft: 16,
                }}
              >
                <MaterialIcons name="close" size={20} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={{ paddingHorizontal: 16 }}>
              <View style={{ marginBottom: 16 }}>
                <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: 'bold', marginBottom: 8 }}>
                  All Steps ({stepInfo.length})
                </Text>
                
                {/* Selection Instructions */}
                {/* <View style={{
                  backgroundColor: theme.colors.palette.neutral100,
                  borderRadius: 8,
                  padding: 12,
                  marginBottom: 12,
                }}>
                  <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: '600', marginBottom: 4 }}>
                    💡 Practice Selection
                  </Text>
                  <Text style={{ color: theme.colors.textDim, fontSize: 12, lineHeight: 16 }}>
                    Select consecutive steps (minimum 5 seconds) to practice with recording and comparison.
                  </Text>
                </View> */}

                {/* Selection Status */}
                {/* {selectedSteps.length > 0 && (
                  <View style={{
                    backgroundColor: theme.colors.palette.neutral100,
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 12,
                  }}>
                    <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: '600', marginBottom: 4 }}>
                      Selected: {selectedSteps.length} steps ({totalDuration.toFixed(1)}s)
                    </Text>
                    {!isConsecutive && (
                      <Text style={{ color: theme.colors.error, fontSize: 12 }}>
                        ⚠️ Please select consecutive steps only
                      </Text>
                    )}
                    {totalDuration < 5 && (
                      <Text style={{ color: theme.colors.error, fontSize: 12 }}>
                        ⚠️ Minimum 5 seconds required
                      </Text>
                    )}
                    {isValidForRecording && (
                      <Text style={{ color: theme.colors.success, fontSize: 12 }}>
                        ✅ Ready to record!
                      </Text>
                    )}
                  </View>
                )} */}
              </View>
              
              {stepInfo.map((step, index) => {
                const isActive = index === currentStep;
                const isSelected = selectedSteps.includes(index);
                
                return (
                  <TouchableOpacity
                    key={index}
                    onPress={() => handleStepToggle(index)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                      backgroundColor: isSelected 
                        ? theme.colors.tint + '20' 
                        : isActive 
                          ? theme.colors.tint + '10' 
                          : 'transparent',
                      borderRadius: 8,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: isSelected 
                        ? theme.colors.tint 
                        : isActive 
                          ? theme.colors.tint 
                          : theme.colors.border,
                    }}
                  >
                    {/* Checkbox */}
                    <View style={{
                      width: 20,
                      height: 20,
                      borderRadius: 4,
                      borderWidth: 2,
                      borderColor: isSelected ? theme.colors.tint : theme.colors.border,
                      backgroundColor: isSelected ? theme.colors.tint : 'transparent',
                      marginRight: 12,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}>
                      {isSelected && (
                        <MaterialIcons name="check" size={14} color={theme.colors.palette.neutral100} />
                      )}
                    </View>

                    {/* Step Info */}
                    <View style={{ flex: 1 }}>
                      <Text style={{ 
                        color: isSelected ? theme.colors.tint : theme.colors.text, 
                        fontWeight: isSelected ? 'bold' : 'normal',
                        fontSize: 16,
                      }}>
                        {step.stepName}
                      </Text>
                      <Text style={{ color: theme.colors.textDim, fontSize: 12 }}>
                        {formatTime(step.startSeconds)} - {formatTime(step.endSeconds)}
                      </Text>
                    </View>

                    {/* Current Step Indicator */}
                    {isActive && (
                      <View style={{
                        backgroundColor: theme.colors.tint,
                        borderRadius: 12,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                      }}>
                        <Text style={{ color: theme.colors.palette.neutral100, fontSize: 10, fontWeight: 'bold' }}>
                          NOW
                        </Text>
                      </View>
                    )}

                    {/* Play Button */}
                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation();
                        handleStepSelect(index);
                      }}
                      style={{
                        marginLeft: 8,
                        padding: 8,
                        borderRadius: 6,
                        backgroundColor: theme.colors.tint,
                      }}
                    >
                      <MaterialIcons name="play-arrow" size={16} color={theme.colors.palette.neutral100} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Comparison Modal (Phase 4 Mobile) */}
        {showComparisonModal && userRecordingUrl && (
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.9)',
            zIndex: 1000,
          }}>
            <View style={{
              flex: 1,
              backgroundColor: theme.colors.background,
              margin: 16,
              borderRadius: 16,
              overflow: 'hidden',
            }}>
              {/* Modal Header */}
              <View style={{
                padding: 20,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.border,
              }}>
                {/* Title Row */}
                <View style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 16,
                }}>
                  <View>
                    <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: 'bold' }}>
                      Practice Comparison
                    </Text>
                    <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>
                      Practice from step {selectedSteps[0] + 1} to step {selectedSteps[selectedSteps.length - 1] + 1}
                    </Text>
                  </View>
                  
                  {/* Close Button */}
                  <TouchableOpacity
                    style={{
                      backgroundColor: theme.colors.background,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      borderRadius: 8,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                    }}
                    onPress={handleCloseComparison}
                  >
                    <MaterialIcons name="close" size={16} color={theme.colors.text} />
                    <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: '600' }}>Close</Text>
                  </TouchableOpacity>
                </View>
                
                {/* Speed Control Row */}
                <View style={{ 
                  flexDirection: 'row', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  marginBottom: 16,
                }}>
                  <Text style={{ color: theme.colors.textDim, fontSize: 14, fontWeight: '600' }}>
                    Speed: {comparisonPlaybackRate.toFixed(2)}x
                  </Text>
                  <Slider
                    style={{ flex: 1, height: 30, marginHorizontal: 16 }}
                    minimumValue={0.25}
                    maximumValue={2.0}
                    value={comparisonPlaybackRate}
                    onValueChange={handleComparisonSpeedChange}
                    minimumTrackTintColor={theme.colors.tint}
                    maximumTrackTintColor={theme.colors.border}
                    thumbTintColor={theme.colors.tint}
                  />
                </View>
                
                {/* Action Buttons Row */}
                <View style={{ 
                  flexDirection: 'row', 
                  gap: 8,
                  justifyContent: 'space-between',
                }}>
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      backgroundColor: theme.colors.tint,
                      borderRadius: 6,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                    }}
                    onPress={isComparisonPlaying ? handlePauseBothVideos : handlePlayBothVideos}
                  >
                    <MaterialIcons 
                      name={isComparisonPlaying ? "pause" : "play-arrow"} 
                      size={16} 
                      color={theme.colors.palette.neutral100} 
                    />
                    <Text style={{ color: theme.colors.palette.neutral100, fontSize: 12, fontWeight: '600' }}>
                      {isComparisonPlaying ? 'Pause' : 'Play'}
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      backgroundColor: theme.colors.background,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      borderRadius: 6,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                    }}
                    onPress={handleRetake}
                  >
                    <MaterialIcons name="refresh" size={16} color={theme.colors.text} />
                    <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: '600' }}>Retake</Text>
                  </TouchableOpacity>
                  
                  {/* Layout Toggle Button */}
                  <TouchableOpacity
                    style={{
                      backgroundColor: theme.colors.background,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      borderRadius: 6,
                      paddingVertical: 8,
                      paddingHorizontal: 10,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 3,
                    }}
                    onPress={() => setIsStackedLayout(!isStackedLayout)}
                  >
                    <MaterialIcons 
                      name={isStackedLayout ? "view-column" : "view-agenda"} 
                      size={16} 
                      color={theme.colors.text} 
                    />
                    <Text style={{ color: theme.colors.text, fontSize: 11, fontWeight: '600' }}>
                      {isStackedLayout ? 'Side-by-Side' : 'Stacked'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

                            {/* Video Comparison Container - Dynamic Layout */}
              <ScrollView 
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 16 }}
                showsVerticalScrollIndicator={false}
                bounces={false}
              >
                {isStackedLayout ? (
                  /* Stacked Layout - User Video on Top, Demo Video on Bottom */
                  <View>
                    {/* User Recording - Top Priority */}
                    <View style={{ marginBottom: 16 }}>
                      <View style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                      }}>
                        <Text style={{ 
                          color: theme.colors.text, 
                          fontSize: 16, 
                          fontWeight: '600'
                        }}>
                          Your Recording
                        </Text>
                        {/* Mirror Button for User Video */}
                        <TouchableOpacity
                          style={{
                            backgroundColor: theme.colors.background,
                            borderWidth: 1,
                            borderColor: theme.colors.border,
                            borderRadius: 5,
                            paddingVertical: 4,
                            paddingHorizontal: 8,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 3,
                          }}
                          onPress={() => setIsUserVideoMirrored(!isUserVideoMirrored)}
                        >
                          <MaterialIcons name="flip" size={12} color={isUserVideoMirrored ? theme.colors.tint : theme.colors.text} />
                          <Text style={{ 
                            color: isUserVideoMirrored ? theme.colors.tint : theme.colors.text, 
                            fontSize: 11, 
                            fontWeight: '600' 
                          }}>
                            Mirror
                          </Text>
                        </TouchableOpacity>
                      </View>
                      
                      {/* User Video Container - Optimized for full visibility */}
                      <View style={{
                        width: '100%',
                        height: 320,
                        borderRadius: 12,
                        overflow: 'hidden',
                        backgroundColor: '#000',
                        borderWidth: 2,
                        borderColor: theme.colors.tint,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}>
                        {userRecordingUrl ? (
                          <Video
                            ref={(ref) => setUserVideoRef(ref)}
                            source={{ uri: userRecordingUrl }}
                            style={{ 
                              width: '100%',
                              height: '100%',
                              transform: [{ scaleX: isUserVideoMirrored ? -1 : 1 }]
                            }}
                            resizeMode={ResizeMode.CONTAIN}
                            shouldPlay={false}
                            isMuted={true}
                            useNativeControls={false}
                            onPlaybackStatusUpdate={handleUserVideoStatusUpdate}
                          />
                        ) : (
                          <View style={{
                            flex: 1,
                            justifyContent: 'center',
                            alignItems: 'center',
                            backgroundColor: '#1a1a1a',
                          }}>
                            <MaterialIcons name="videocam-off" size={32} color={theme.colors.textDim} />
                            <Text style={{ 
                              color: theme.colors.textDim, 
                              fontSize: 12, 
                              marginTop: 8,
                              textAlign: 'center',
                              paddingHorizontal: 8,
                            }}>
                              No recording available
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>

                    {/* Reference Video - Bottom */}
                    <View>
                      <Text style={{ 
                        color: theme.colors.text, 
                        fontSize: 16, 
                        fontWeight: '600',
                        marginBottom: 8,
                      }}>
                      Reference Video
                    </Text>
                      
                                            {/* Reference Video Container */}
                    <View style={{
                      width: '100%',
                        height: 280,
                      borderRadius: 12,
                      overflow: 'hidden',
                      backgroundColor: '#000',
                      borderWidth: 2,
                      borderColor: theme.colors.border,
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}>
                      <Video
                        ref={(ref) => setReferenceVideoRef(ref)}
                        source={{ uri: breakdownData.playable_video_url }}
                        style={{ 
                          width: '100%', 
                          height: '100%',
                        }}
                          resizeMode={ResizeMode.CONTAIN}
                        shouldPlay={false}
                        isMuted={false}
                        useNativeControls={false}
                        onPlaybackStatusUpdate={handleReferenceVideoStatusUpdate}
                        onLoad={() => {
                            // Seek to segment start and set the correct playback rate
                          if (referenceVideoRef) {
                            referenceVideoRef.setPositionAsync(segmentStartTime * 1000)
                              referenceVideoRef.setRateAsync(comparisonPlaybackRate, true)
                          }
                        }}
                      />
                    </View>
                  </View>
                  </View>
                ) : (
                  /* Side-by-Side Layout */
                  <View>
                    {/* Video Labels Row */}
                    <View style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      marginBottom: 12,
                    }}>
                      <Text style={{ 
                        color: theme.colors.text, 
                        fontSize: 14, 
                        fontWeight: '600',
                        flex: 1,
                        textAlign: 'center'
                      }}>
                        Reference Video
                    </Text>
                      <Text style={{ 
                        color: theme.colors.text, 
                        fontSize: 14, 
                        fontWeight: '600',
                        flex: 1,
                        textAlign: 'center'
                      }}>
                        Your Recording
                      </Text>
                    </View>

                    {/* Videos Side-by-Side */}
                    <View style={{
                      flexDirection: 'row',
                      gap: 12,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}>
                      {(() => {
                        const containerWidth = 160
                        const containerHeight = 240
                        
                        return (
                          <>
                            {/* Reference Video */}
                            <View style={{
                              width: containerWidth,
                              height: containerHeight,
                      borderRadius: 12,
                      overflow: 'hidden',
                      backgroundColor: '#000',
                      borderWidth: 2,
                      borderColor: theme.colors.border,
                              justifyContent: 'center',
                              alignItems: 'center',
                            }}>
                              <Video
                                ref={(ref) => setReferenceVideoRef(ref)}
                                source={{ uri: breakdownData.playable_video_url }}
                                style={{ 
                                  width: containerWidth,
                                  height: containerHeight,
                                }}
                                resizeMode={ResizeMode.CONTAIN}
                                shouldPlay={false}
                                isMuted={false}
                                useNativeControls={false}
                                onPlaybackStatusUpdate={handleReferenceVideoStatusUpdate}
                                onLoad={() => {
                                  if (referenceVideoRef) {
                                    referenceVideoRef.setPositionAsync(segmentStartTime * 1000)
                                    referenceVideoRef.setRateAsync(comparisonPlaybackRate, true)
                                  }
                                }}
                              />
                  </View>

                  {/* User Recording */}
                    <View style={{
                              width: containerWidth,
                              height: containerHeight,
                      borderRadius: 12,
                      overflow: 'hidden',
                      backgroundColor: '#000',
                      borderWidth: 2,
                      borderColor: theme.colors.border,
                              justifyContent: 'center',
                              alignItems: 'center',
                    }}>
                      {userRecordingUrl ? (
                        <Video
                          ref={(ref) => setUserVideoRef(ref)}
                          source={{ uri: userRecordingUrl }}
                          style={{ 
                                    width: containerWidth,
                                    height: containerHeight,
                                    transform: [{ scaleX: isUserVideoMirrored ? -1 : 1 }]
                                  }}
                                  resizeMode={ResizeMode.CONTAIN}
                          shouldPlay={false}
                          isMuted={true}
                          useNativeControls={false}
                          onPlaybackStatusUpdate={handleUserVideoStatusUpdate}
                        />
                      ) : (
                        <View style={{
                          flex: 1,
                          justifyContent: 'center',
                          alignItems: 'center',
                          backgroundColor: '#1a1a1a',
                        }}>
                                  <MaterialIcons name="videocam-off" size={32} color={theme.colors.textDim} />
                                  <Text style={{ 
                                    color: theme.colors.textDim, 
                                    fontSize: 12, 
                                    marginTop: 8,
                                    textAlign: 'center',
                                    paddingHorizontal: 8,
                                  }}>
                            No recording available
                          </Text>
                        </View>
                      )}
                    </View>
                          </>
                        )
                      })()} 
                  </View>
                    
                                        {/* Mirror Button for Side-by-Side */}
                    <View style={{
                      alignItems: 'center',
                      marginTop: 8,
                    }}>
                      <TouchableOpacity
                        style={{
                          backgroundColor: theme.colors.background,
                          borderWidth: 1,
                          borderColor: theme.colors.border,
                          borderRadius: 6,
                          paddingVertical: 6,
                          paddingHorizontal: 10,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                        }}
                        onPress={() => setIsUserVideoMirrored(!isUserVideoMirrored)}
                      >
                        <MaterialIcons name="flip" size={14} color={isUserVideoMirrored ? theme.colors.tint : theme.colors.text} />
                        <Text style={{ 
                          color: isUserVideoMirrored ? theme.colors.tint : theme.colors.text, 
                          fontSize: 12, 
                          fontWeight: '600' 
                        }}>
                          Mirror Your Video
                        </Text>
                      </TouchableOpacity>
                </View>
                  </View>
                )}
              </ScrollView>
            </View>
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
    paddingVertical: Dimensions.get('window').width < 400 ? 2 : 4, // Reduced padding for small screens
  },
  controlButtonText: {
    color: 'white',
    fontSize: Dimensions.get('window').width < 400 ? 9 : 10, // Smaller font for small screens
    fontWeight: '500',
    marginTop: Dimensions.get('window').width < 400 ? 1 : 2, // Reduced margin for small screens
    textAlign: 'center',
  },
})