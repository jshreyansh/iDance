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
  
  // Step Selection States (Phase 1)
  const [selectedSteps, setSelectedSteps] = useState<number[]>([])
  const [totalDuration, setTotalDuration] = useState(0)
  const [isConsecutive, setIsConsecutive] = useState(true)
  const [isValidForRecording, setIsValidForRecording] = useState(false)
  
  // Video Segment Playback States (Phase 2)
  const [segmentStartTime, setSegmentStartTime] = useState(0)
  const [segmentEndTime, setSegmentEndTime] = useState(0)
  const [isSegmentMode, setIsSegmentMode] = useState(false)
  const [segmentPlaybackRate, setSegmentPlaybackRate] = useState(1.0)
  const [showSegmentSpeedSlider, setShowSegmentSpeedSlider] = useState(false)
  
  // Recording States (Phase 3)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const [userRecordingBlob, setUserRecordingBlob] = useState<Blob | null>(null)
  const [userRecordingUrl, setUserRecordingUrl] = useState<string | null>(null)
  const [showComparison, setShowComparison] = useState(false)
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null)
  const [recordingChunks, setRecordingChunks] = useState<Blob[]>([])
  const [recordingTimer, setRecordingTimer] = useState<NodeJS.Timeout | null>(null)
  
  // Validation Popup State
  const [showValidationPopup, setShowValidationPopup] = useState(false)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  
  // Loop Validation Popup State
  const [showLoopValidationPopup, setShowLoopValidationPopup] = useState(false)
  
  // Synchronized Playback States
  const [isComparisonPlaying, setIsComparisonPlaying] = useState(false)
  const [comparisonPlaybackRate, setComparisonPlaybackRate] = useState(1.0)
  const [referenceVideoRef, setReferenceVideoRef] = useState<Video | null>(null)
  const [userVideoRef, setUserVideoRef] = useState<Video | null>(null)
  const [isUserVideoMirrored, setIsUserVideoMirrored] = useState(false)
  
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

  // Validate step selection when it changes
  useEffect(() => {
    validateStepSelection(selectedSteps)
  }, [selectedSteps, stepInfo])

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
      setIsValidForRecording(false)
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

    // Validate minimum duration (5 seconds)
    const isValidDuration = duration >= 5

    setIsConsecutive(isConsecutiveSteps)
    setTotalDuration(duration)
    setIsValidForRecording(isConsecutiveSteps && isValidDuration)
  }

  const checkValidationAndShowPopup = () => {
    const errors: string[] = []
    
    if (selectedSteps.length === 0) {
      errors.push('Please select at least one step to record')
    }
    
    if (selectedSteps.length > 0 && !isConsecutive) {
      errors.push('Please select consecutive steps only')
    }
    
    if (selectedSteps.length > 0 && totalDuration < 5) {
      errors.push('Selected steps must be at least 5 seconds long')
    }
    
    if (errors.length > 0) {
      setValidationErrors(errors)
      setShowValidationPopup(true)
      return false
    }
    
    return true
  }

  const handleStartRecording = () => {
    // Check validation first
    if (!checkValidationAndShowPopup()) {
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
        setSegmentPlaybackRate(playbackRate) // Use current playback rate as default
        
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

  const handleExitSegmentMode = () => {
    setIsSegmentMode(false)
    setSegmentStartTime(0)
    setSegmentEndTime(0)
    setSegmentPlaybackRate(1.0)
    setShowSegmentSpeedSlider(false)
    
    // Reset to normal playback rate
    if (videoRef.current) {
      videoRef.current.setRateAsync(playbackRate, true)
    }
  }

  // Recording functions (Phase 3)
  const startRecording = async () => {
    if (!cameraStream || !isSegmentMode) return
    
    try {
      // Clear any existing recording
      setUserRecordingBlob(null)
      setUserRecordingUrl(null)
      setRecordingChunks([])
      
      // Create MediaRecorder
      const recorder = new MediaRecorder(cameraStream, {
        mimeType: 'video/webm;codecs=vp9',
        videoBitsPerSecond: 2500000 // 2.5 Mbps for good quality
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
        
        // Show comparison interface
        setShowComparison(true)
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
        duration: segmentEndTime - segmentStartTime
      })
      
    } catch (error) {
      console.error('Failed to start recording:', error)
      Alert.alert('Recording Error', 'Failed to start recording. Please try again.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop()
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
    setShowComparison(false)
    setRecordingTime(0)
    
    // Reset comparison state
    setIsComparisonPlaying(false)
    setComparisonPlaybackRate(1.0)
    setReferenceVideoRef(null)
    setUserVideoRef(null)
    setIsUserVideoMirrored(false)
    
    // Clean up blob URL
    if (userRecordingUrl) {
      URL.revokeObjectURL(userRecordingUrl)
    }
  }

  const handleCloseComparison = () => {
    setShowComparison(false)
    
    // Reset comparison state
    setIsComparisonPlaying(false)
    setComparisonPlaybackRate(1.0)
    setReferenceVideoRef(null)
    setUserVideoRef(null)
    setIsUserVideoMirrored(false)
    
    handleRetake() // Clean up recording data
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
        // Get current position of reference video to maintain it
        const refStatus = await referenceVideoRef.getStatusAsync()
        let currentPosition = 0
        
        if (refStatus.isLoaded) {
          currentPosition = refStatus.positionMillis || 0
        }
        
        // Ensure reference video stays within segment bounds
        const segmentStartMs = segmentStartTime * 1000
        const segmentEndMs = segmentEndTime * 1000
        
        let adjustedPosition = currentPosition
        if (currentPosition < segmentStartMs) {
          adjustedPosition = segmentStartMs
        } else if (currentPosition > segmentEndMs) {
          adjustedPosition = segmentStartMs
        }
        
        // Apply new rate and maintain position
        await referenceVideoRef.setStatusAsync({
          positionMillis: adjustedPosition,
          shouldPlay: true,
          rate: newRate,
          shouldCorrectPitch: true,
        })
        
        // User video should always play at 1.0x (natural speed of user's performance)
        // Only the reference video speed is adjusted for comparison purposes
        await userVideoRef.setRateAsync(1.0, true)
      } catch (error) {
        console.error('Failed to change comparison playback rate:', error)
      }
    }
  }

  const handleComparisonSeek = async (position: number) => {
    if (!referenceVideoRef || !userVideoRef) return
    
    try {
      // Seek both videos to the same position
      await referenceVideoRef.setPositionAsync(position * 1000)
      await userVideoRef.setPositionAsync(position * 1000)
    } catch (error) {
      console.error('Failed to seek comparison videos:', error)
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
      
      // If looping is active, update the loop step index to the new step
      if (isLooping) {
        setLoopStepIndex(stepIndex)
      }
      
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

  const handleLoopToggle = async () => {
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
          if (selectedSteps.length > 0 && selectedSteps.includes(loopStepIndex)) {
            // Loop the selected segment
            const firstStep = stepInfo[selectedSteps[0]]
            const lastStep = stepInfo[selectedSteps[selectedSteps.length - 1]]
            
            if (firstStep && lastStep && typeof status.positionMillis === 'number') {
              const posMs = status.positionMillis
              const startMs = firstStep.startSeconds * 1000
              const endMs = lastStep.endSeconds * 1000
              const epsilon = 100 // ms window near the end

              // When at or past the end of the selected segment, jump back to start
              if (posMs >= endMs - epsilon) {
                videoRef.current?.setPositionAsync(startMs).catch((error) => {
                  console.error('Loop setPositionAsync failed:', error)
                  // If setPositionAsync fails, disable loop to avoid stuck state
                  setIsLooping(false)
                  setLoopStepIndex(null)
                })
              }
            }
          } else {
            // Loop single step (fallback or when no steps selected)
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
        }

        // Handle segment mode looping (Phase 2)
        if (isSegmentMode && typeof status.positionMillis === 'number') {
          const posMs = status.positionMillis
          const startMs = segmentStartTime * 1000
          const endMs = segmentEndTime * 1000
          const epsilon = 200 // ms window near the end/start

          // When at or past the end of segment, loop back to start
          if (posMs >= endMs - epsilon) {
            videoRef.current?.setStatusAsync({
              positionMillis: startMs,
              shouldPlay: true,
              rate: segmentPlaybackRate,
              shouldCorrectPitch: true,
            }).catch((error) => {
              console.error('Segment loop setStatusAsync failed:', error)
            })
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

  // Cleanup recording timer on unmount
  useEffect(() => {
    return () => {
      if (recordingTimer) {
        clearInterval(recordingTimer)
      }
      if (userRecordingUrl) {
        URL.revokeObjectURL(userRecordingUrl)
      }
    }
  }, [recordingTimer, userRecordingUrl])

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
          <Text style={[styles.title, { color: theme.colors.text }]}>Dance Choreography Breakdown</Text>
        </View>

        {/* Main Content - Three Panel Layout */}
        <View style={styles.mainContainer}>
          {/* Left Panel: Controls */}
          <View style={styles.leftPanel}>
            {/* Controls Panel */}
            <View style={[styles.panel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
              <Text style={[styles.panelTitle, { color: theme.colors.text }]}>
                {isSegmentMode ? 'Practice Segment Mode' : ''}
              </Text>
              <Text style={[styles.panelSubtitle, { color: theme.colors.textDim }]}>
                {isSegmentMode 
                  ? `Playing steps ${selectedSteps[0] + 1}-${selectedSteps[selectedSteps.length - 1] + 1} (${(segmentEndTime - segmentStartTime).toFixed(1)}s at ${segmentPlaybackRate.toFixed(2)}x = ${((segmentEndTime - segmentStartTime) / segmentPlaybackRate).toFixed(1)}s)`
                  : 'Learn dance step by step'
                }
              </Text>
              
              {/* Global Controls */}
              <View style={styles.controlsContainer}>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]} onPress={isSegmentMode ? handleSegmentPlayPause : handlePlayPause}>
                  <MaterialIcons name={isPlaying ? "pause" : "play-arrow"} size={15} color={theme.colors.palette.neutral100} />
                  <Text style={[styles.controlButtonText, { color: theme.colors.palette.neutral100 }]}>
                    {isPlaying ? 'Pause' : 'Play'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} onPress={handleMirrorToggle}>
                  <MaterialIcons name="flip" size={15} color={isMirrored ? theme.colors.tint : theme.colors.text} />
                  <Text style={[styles.controlButtonText, { color: isMirrored ? theme.colors.tint : theme.colors.text }]}>Mirror</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} onPress={handleMuteToggle}>
                  <MaterialIcons name={isMuted ? "volume-off" : "volume-up"} size={15} color={theme.colors.text} />
                  <Text style={[styles.controlButtonText, { color: theme.colors.text }]}>
                    {isMuted ? 'Mute' : 'Unmute'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} onPress={isSegmentMode ? handleSegmentSpeedChange : () => setShowSpeedSlider(!showSpeedSlider)}>
                  <MaterialIcons name="speed" size={15} color={(isSegmentMode ? showSegmentSpeedSlider : showSpeedSlider) ? theme.colors.tint : theme.colors.text} />
                  <Text style={[styles.controlButtonText, { color: (isSegmentMode ? showSegmentSpeedSlider : showSpeedSlider) ? theme.colors.tint : theme.colors.text }]}>Speed</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} onPress={handleLoopToggle}>
                  <MaterialIcons name="repeat" size={15} color={isLooping ? theme.colors.tint : theme.colors.text} />
                  <Text style={[styles.controlButtonText, { color: isLooping ? theme.colors.tint : theme.colors.text }]}>loop step</Text>
                </TouchableOpacity>
                {!isSegmentMode ? (
                  <TouchableOpacity 
                    style={[
                      styles.controlButton, 
                      { 
                        backgroundColor: isValidForRecording ? theme.colors.tint : theme.colors.background, 
                        borderColor: isValidForRecording ? theme.colors.tint : theme.colors.border 
                      }
                    ]} 
                    onPress={handleStartRecording}
                  >
                    <MaterialIcons 
                      name="fiber-manual-record" 
                      size={20} 
                      color={isValidForRecording ? theme.colors.palette.neutral100 : theme.colors.textDim} 
                    />
                    <Text style={[
                      styles.controlButtonText, 
                      { color: isValidForRecording ? theme.colors.palette.neutral100 : theme.colors.textDim }
                    ]}>
                      Record
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    {!isRecording ? (
                      <TouchableOpacity 
                        style={[
                          styles.controlButton, 
                          { 
                            backgroundColor: theme.colors.tint, 
                            borderColor: theme.colors.tint 
                          }
                        ]} 
                        onPress={startRecording}
                      >
                        <MaterialIcons 
                          name="fiber-manual-record" 
                          size={20} 
                          color={theme.colors.palette.neutral100} 
                        />
                        <Text style={[
                          styles.controlButtonText, 
                          { color: theme.colors.palette.neutral100 }
                        ]}>
                          Start Recording
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity 
                        style={[
                          styles.controlButton, 
                          { 
                            backgroundColor: theme.colors.error, 
                            borderColor: theme.colors.error 
                          }
                        ]} 
                        onPress={stopRecording}
                      >
                        <MaterialIcons 
                          name="stop" 
                          size={20} 
                          color={theme.colors.palette.neutral100} 
                        />
                        <Text style={[
                          styles.controlButtonText, 
                          { color: theme.colors.palette.neutral100 }
                        ]}>
                          Stop Recording
                        </Text>
                      </TouchableOpacity>
                    )}
                    
                    <TouchableOpacity 
                      style={[
                        styles.controlButton, 
                        { 
                          backgroundColor: theme.colors.background, 
                          borderColor: theme.colors.border 
                        }
                      ]} 
                      onPress={handleExitSegmentMode}
                    >
                      <MaterialIcons 
                        name="close" 
                        size={20} 
                        color={theme.colors.text} 
                      />
                      <Text style={[
                        styles.controlButtonText, 
                        { color: theme.colors.text }
                      ]}>
                        Exit Recording
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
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

              {/* Segment Speed Slider */}
              {showSegmentSpeedSlider && isSegmentMode && (
                <View style={[styles.speedContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
                  <Text style={[styles.speedLabel, { color: theme.colors.text }]}>Segment Speed: {segmentPlaybackRate.toFixed(2)}x</Text>
                  <Slider
                    style={{ width: '100%', height: 40 }}
                    minimumValue={0.5}
                    maximumValue={2.0}
                    value={segmentPlaybackRate}
                    onValueChange={handleSegmentSpeedSliderChange}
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
                    const isSelected = selectedSteps.includes(idx);
                    
                    return (
                      <TouchableOpacity
                        key={idx}
                        onPress={() => handleStepSelect(idx)}
                        style={[
                          styles.timelineStep,
                          { left: `${percent}%` },
                          { 
                            backgroundColor: isSelected 
                              ? theme.colors.tint 
                              : isActive 
                                ? theme.colors.tint + '80' 
                                : theme.colors.background 
                          },
                          { 
                            borderColor: isSelected 
                              ? theme.colors.tint 
                              : isActive 
                                ? theme.colors.tint 
                                : theme.colors.border 
                          }
                        ]}
                      >
                        <Text style={[
                          styles.timelineStepText, 
                          { 
                            color: isSelected || isActive 
                              ? theme.colors.palette.neutral100 
                              : theme.colors.text 
                          }
                        ]}>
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
              <View style={{ marginBottom: 16 }}>
                {/* <Text style={[styles.panelTitle, { color: theme.colors.text }]}>Dance Steps</Text> */}
                
                {/* Selection Status */}
                {selectedSteps.length > 0 && (
                  <View style={{
                    backgroundColor: theme.colors.palette.neutral100,
                    borderRadius: 8,
                    padding: 12,
                    marginTop: 8,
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
                          ⚠️ Minimum 5 seconds required to record and compare
                        </Text>
                       
                      )}
                      {selectedSteps.length > 0 && isConsecutive && (
                        <Text style={{ color: theme.colors.success, fontSize: 12 }}>
                          🔄 Loop selected steps to practice
                        </Text>
                      )}
                      {isValidForRecording && (
                        <Text style={{ color: theme.colors.success, fontSize: 12 }}>
                          ✅ Ready to record!
                        </Text>
                      )}
                  </View>
                )}
              </View>
              
              <ScrollView style={styles.stepsList} showsVerticalScrollIndicator={false}>
                {stepInfo.map((step, idx) => {
                  const isActive = idx === currentStep;
                  const isSelected = selectedSteps.includes(idx);
                  
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.stepCard,
                        { 
                          backgroundColor: isSelected 
                            ? theme.colors.tint + '20' 
                            : isActive 
                              ? theme.colors.tint + '10' 
                              : theme.colors.background 
                        },
                        { 
                          borderColor: isSelected 
                            ? theme.colors.tint 
                            : isActive 
                              ? theme.colors.tint 
                              : theme.colors.border 
                        }
                      ]}
                    >
                      <View style={styles.stepHeader}>
                        <View style={styles.stepInfo}>
                          {/* Checkbox */}
                          <TouchableOpacity
                            onPress={() => handleStepToggle(idx)}
                            style={{
                              width: 20,
                              height: 20,
                              borderRadius: 4,
                              borderWidth: 2,
                              borderColor: isSelected ? theme.colors.tint : theme.colors.border,
                              backgroundColor: isSelected ? theme.colors.tint : 'transparent',
                              marginRight: 12,
                              justifyContent: 'center',
                              alignItems: 'center',
                            }}
                          >
                            {isSelected && (
                              <MaterialIcons name="check" size={14} color={theme.colors.palette.neutral100} />
                            )}
                          </TouchableOpacity>
                          
                          <View style={[styles.stepBadge, { backgroundColor: theme.colors.tint }]}>
                            <Text style={[styles.stepBadgeText, { color: theme.colors.palette.neutral100 }]}>Step {idx + 1}</Text>
                          </View>
                          {/* <Text style={[styles.stepName, { color: theme.colors.text }]}>{step.stepName}</Text> */}
                        </View>
                        <TouchableOpacity
                          style={[styles.playStepButton, { backgroundColor: theme.colors.transparent, borderColor: theme.colors.tint }]}
                          onPress={(e) => {
                            e.stopPropagation();
                            handleStepSelect(idx);
                          }}
                        >
                          <MaterialIcons name="play-arrow" size={16} color={theme.colors.text} />
                          <Text style={[styles.playStepButtonText, { color: theme.colors.text }]}>Play</Text>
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
              <Text style={[styles.cameraTitle, { color: theme.colors.text }]}>
                {isSegmentMode ? 'Practice Recording' : 'Practice Mirror'}
              </Text>
              <Text style={[styles.cameraSubtitle, { color: theme.colors.textDim }]}>
                {isSegmentMode 
                  ? `Steps ${selectedSteps[0] + 1}-${selectedSteps[selectedSteps.length - 1] + 1} (${(segmentEndTime - segmentStartTime).toFixed(1)}s)`
                  : '(For AI Coaching)'
                }
              </Text>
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
                  
                  {/* Recording Overlay */}
                  {isRecording && (
                    <View style={styles.recordingOverlay}>
                      <View style={styles.recordingIndicator}>
                        <MaterialIcons name="fiber-manual-record" size={24} color="red" />
                        <Text style={styles.recordingTimer}>
                          {formatTime(recordingTime)}
                        </Text>
                      </View>
                    </View>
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
              {/* Regular Camera Controls */}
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

        {/* Loop Validation Popup */}
        {showLoopValidationPopup && (
          <View style={styles.validationPopupOverlay}>
            <View style={[styles.validationPopup, { backgroundColor: theme.colors.background }]}>
              {/* Popup Header */}
              <View style={[styles.validationPopupHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.validationPopupTitle, { color: theme.colors.text }]}>
                  Loop Requires Consecutive Steps
                </Text>
                <TouchableOpacity
                  style={styles.validationPopupCloseButton}
                  onPress={() => setShowLoopValidationPopup(false)}
                >
                  <MaterialIcons name="close" size={24} color={theme.colors.text} />
                </TouchableOpacity>
              </View>

              {/* Popup Content */}
              <View style={styles.validationPopupContent}>
                <View style={styles.validationHeroSection}>
                  <View style={[styles.validationHeroIcon, { backgroundColor: theme.colors.tint + '15' }]}>
                    <MaterialIcons name="repeat" size={32} color={theme.colors.tint} />
                  </View>
                  <Text style={[styles.validationHeroTitle, { color: theme.colors.text }]}>
                    Loop Selected Steps
                  </Text>
                  <Text style={[styles.validationHeroSubtitle, { color: theme.colors.textDim }]}>
                    Loop works with consecutive steps only
                  </Text>
                </View>
                
                <View style={[styles.validationErrorsContainer, { borderTopColor: theme.colors.border }]}>
                  <View style={[styles.validationErrorCard, { backgroundColor: theme.colors.error + '10', borderColor: theme.colors.error + '30' }]}>
                    <MaterialIcons name="info" size={16} color={theme.colors.error} />
                    <Text style={[styles.validationErrorText, { color: theme.colors.text }]}>
                      Please select consecutive steps to enable looping. Non-consecutive steps cannot be looped together.
                    </Text>
                  </View>
                </View>
              </View>

              {/* Popup Footer */}
              <View style={[styles.validationPopupFooter, { borderTopColor: theme.colors.border }]}>
                <TouchableOpacity
                  style={[styles.validationPopupButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]}
                  onPress={() => setShowLoopValidationPopup(false)}
                >
                  <Text style={[styles.validationPopupButtonText, { color: theme.colors.palette.neutral100 }]}>
                    Got it!
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Validation Popup */}
        {showValidationPopup && (
          <View style={styles.validationPopupOverlay}>
            <View style={[styles.validationPopup, { backgroundColor: theme.colors.background }]}>
              {/* Popup Header */}
              <View style={[styles.validationPopupHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.validationPopupTitle, { color: theme.colors.text }]}>
                  Let's Practice Together!
                </Text>
                <TouchableOpacity
                  style={styles.validationPopupCloseButton}
                  onPress={() => setShowValidationPopup(false)}
                >
                  <MaterialIcons name="close" size={24} color={theme.colors.text} />
                </TouchableOpacity>
              </View>

              {/* Popup Content */}
              <View style={styles.validationPopupContent}>
                <View style={styles.validationHeroSection}>
                  <View style={[styles.validationHeroIcon, { backgroundColor: theme.colors.tint + '15' }]}>
                    <MaterialIcons name="school" size={32} color={theme.colors.tint} />
                  </View>
                  <Text style={[styles.validationHeroTitle, { color: theme.colors.text }]}>
                    Master Your Moves
                  </Text>
                  <Text style={[styles.validationHeroSubtitle, { color: theme.colors.textDim }]}>
                    Professional dance practice with AI coaching
                  </Text>
                </View>
                
                <View style={styles.validationStepsContainer}>
                  <View style={styles.validationStepHorizontal}>
                    <View style={[styles.validationStepIcon, { backgroundColor: theme.colors.tint + '20' }]}>
                      <MaterialIcons name="checklist" size={18} color={theme.colors.tint} />
                    </View>
                    <View style={styles.validationStepContent}>
                      <Text style={[styles.validationStepTitle, { color: theme.colors.text }]}>
                        Select Sequence
                      </Text>
                      <Text style={[styles.validationStepDescription, { color: theme.colors.textDim }]}>
                        5+ seconds
                      </Text>
                    </View>
                  </View>
                  
                  <View style={styles.validationStepHorizontal}>
                    <View style={[styles.validationStepIcon, { backgroundColor: theme.colors.tint + '20' }]}>
                      <MaterialIcons name="videocam" size={18} color={theme.colors.tint} />
                    </View>
                    <View style={styles.validationStepContent}>
                      <Text style={[styles.validationStepTitle, { color: theme.colors.text }]}>
                        Practice & Record
                      </Text>
                      <Text style={[styles.validationStepDescription, { color: theme.colors.textDim }]}>
                        Watch & mirror
                      </Text>
                    </View>
                  </View>
                  
                  <View style={styles.validationStepHorizontal}>
                    <View style={[styles.validationStepIcon, { backgroundColor: theme.colors.tint + '20' }]}>
                      <MaterialIcons name="analytics" size={18} color={theme.colors.tint} />
                    </View>
                    <View style={styles.validationStepContent}>
                      <Text style={[styles.validationStepTitle, { color: theme.colors.text }]}>
                        Get Feedback
                      </Text>
                      <Text style={[styles.validationStepDescription, { color: theme.colors.textDim }]}>
                        AI coaching
                      </Text>
                    </View>
                  </View>
                </View>
                
                {validationErrors.length > 0 && (
                  <View style={[styles.validationErrorsContainer, { borderTopColor: theme.colors.border }]}>
                    <View style={[styles.validationErrorCard, { backgroundColor: theme.colors.error + '10', borderColor: theme.colors.error + '30' }]}>
                      <MaterialIcons name="info" size={16} color={theme.colors.error} />
                      <Text style={[styles.validationErrorText, { color: theme.colors.text }]}>
                        {validationErrors[0]}
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              {/* Popup Footer */}
              <View style={[styles.validationPopupFooter, { borderTopColor: theme.colors.border }]}>
                <TouchableOpacity
                  style={[styles.validationPopupButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]}
                  onPress={() => setShowValidationPopup(false)}
                >
                  <Text style={[styles.validationPopupButtonText, { color: theme.colors.palette.neutral100 }]}>
                    Let's Start!
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Comparison Modal */}
        {showComparison && (
          <View style={styles.comparisonModalOverlay}>
            <View style={[styles.comparisonModal, { backgroundColor: theme.colors.background }]}>
              {/* Modal Header */}
              <View style={[styles.comparisonModalHeader, { borderBottomColor: theme.colors.border }]}>
                <View style={styles.comparisonModalTitleContainer}>
                  <Text style={[styles.comparisonModalTitle, { color: theme.colors.text }]}>
                    Practice Comparison
                  </Text>
                  <Text style={[styles.comparisonModalSubtitle, { color: theme.colors.textDim }]}>
                    Steps {selectedSteps[0] + 1}-{selectedSteps[selectedSteps.length - 1] + 1}
                  </Text>
                </View>
                
                {/* Header Controls */}
                <View style={styles.headerControlsContainer}>
                  {/* Action Buttons */}
                  <View style={styles.headerButtonsContainer}>
                    <TouchableOpacity
                      style={[styles.headerButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]}
                      onPress={isComparisonPlaying ? handlePauseBothVideos : handlePlayBothVideos}
                    >
                      <MaterialIcons 
                        name={isComparisonPlaying ? "pause" : "play-arrow"} 
                        size={16} 
                        color={theme.colors.palette.neutral100} 
                      />
                      <Text style={[styles.headerButtonText, { color: theme.colors.palette.neutral100 }]}>
                        {isComparisonPlaying ? 'Pause' : 'Play'}
                      </Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={[styles.headerButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
                      onPress={handleRetake}
                    >
                      <MaterialIcons name="refresh" size={16} color={theme.colors.text} />
                      <Text style={[styles.headerButtonText, { color: theme.colors.text }]}>Retake</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={[styles.headerButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
                      onPress={handleCloseComparison}
                    >
                      <MaterialIcons name="close" size={16} color={theme.colors.text} />
                      <Text style={[styles.headerButtonText, { color: theme.colors.text }]}>Close</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Video Comparison Container */}
              <View style={styles.comparisonModalContent}>
                {/* Reference Video */}
                <View style={styles.comparisonVideoSection}>
                  <Text style={[styles.comparisonVideoLabel, { color: theme.colors.text }]}>Reference</Text>
                  <View style={styles.comparisonVideoFrame}>
                    <Video
                      ref={(ref) => setReferenceVideoRef(ref)}
                      source={{ uri: breakdownData.playable_video_url }}
                      style={styles.comparisonModalVideo}
                      resizeMode={ResizeMode.COVER}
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

                {/* User Recording */}
                <View style={styles.comparisonVideoSection}>
                  <View style={styles.comparisonVideoHeader}>
                    <Text style={[styles.comparisonVideoLabel, { color: theme.colors.text }]}>Your Practice</Text>
                    <TouchableOpacity
                      style={[styles.mirrorButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
                      onPress={() => setIsUserVideoMirrored(!isUserVideoMirrored)}
                    >
                      <MaterialIcons name="flip" size={16} color={isUserVideoMirrored ? theme.colors.tint : theme.colors.text} />
                      <Text style={[styles.mirrorButtonText, { color: isUserVideoMirrored ? theme.colors.tint : theme.colors.text }]}>
                        Mirror
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.comparisonVideoFrame}>
                    {userRecordingUrl && (
                      <Video
                        ref={(ref) => setUserVideoRef(ref)}
                        source={{ uri: userRecordingUrl }}
                        style={[styles.comparisonModalVideo, { transform: [{ scaleX: isUserVideoMirrored ? -1 : 1 }] }]}
                        resizeMode={ResizeMode.COVER}
                        shouldPlay={false}
                        isMuted={true}
                        useNativeControls={false}
                        onPlaybackStatusUpdate={handleUserVideoStatusUpdate}
                      />
                    )}
                  </View>
                </View>
              </View>




            </View>
          </View>
        )}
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
    borderRadius: 10,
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
    
  },
  controlButton: {
    flex: 1,
    minWidth: 80,
    borderWidth: 1,
    borderRadius: 1,
    paddingVertical: 5,
    paddingHorizontal: 5,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  controlButtonText: {
    fontWeight: '600',
    fontSize: 12,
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
    marginBottom: 16,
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
  // Comparison Interface Styles
  comparisonContainer: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    padding: 16,
  },
  comparisonPanel: {
    flex: 1,
    gap: 8,
  },
  comparisonLabel: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  comparisonVideoContainer: {
    flex: 1,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  comparisonVideo: {
    width: '100%',
    height: '100%',
  },
  comparisonControls: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    justifyContent: 'center',
  },
  comparisonButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  comparisonButtonText: {
    fontWeight: '600',
    fontSize: 14,
  },
  // Recording Overlay Styles
  recordingOverlay: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 10,
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  recordingTimer: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  // Comparison Modal Styles
  comparisonModalOverlay: {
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
  },
  comparisonModal: {
    borderRadius: 16,
    width: '95%',
    maxWidth: 1400,
    height: '95%',
    maxHeight: 1000,
    overflow: 'scroll',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  comparisonModalHeader: {
    padding: 24,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  comparisonModalTitleContainer: {
    alignItems: 'flex-start',
  },
  comparisonModalTitle: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 6,
  },
  comparisonModalSubtitle: {
    fontSize: 18,
    fontWeight: '500',
  },
  comparisonModalContent: {
    flex: 1,
    flexDirection: 'row',
    padding: 24,
    gap: 24,
  },
  comparisonVideoSection: {
    flex: 1,
    gap: 16,
  },
  comparisonVideoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  comparisonVideoLabel: {
    fontSize: 20,
    fontWeight: '600',
  },
  mirrorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  mirrorButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  comparisonVideoFrame: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000',
    minHeight: 600,
    height: 700,
    minWidth:400,
    width:500,
    
  },
  comparisonModalVideo: {
    width: '100%',
    height: '100%',
  },
  comparisonModalControls: {
    flexDirection: 'row',
    gap: 20,
    padding: 24,
    justifyContent: 'center',
    borderTopWidth: 1,
  },
  comparisonModalButton: {
    flex: 1,
    maxWidth: 180,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  comparisonModalButtonText: {
    fontWeight: '600',
    fontSize: 18,
  },
  comparisonSpeedContainer: {
    padding: 20,
    borderTopWidth: 1,
  },
  comparisonSpeedLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  headerSpeedContainer: {
    alignItems: 'center',
    gap: 8,
  },
  headerSpeedLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  headerControlsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  headerButtonsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
  },
  headerButtonText: {
    fontWeight: '600',
    fontSize: 12,
  },
  // Validation Popup Styles
  validationPopupOverlay: {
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
  },
  validationPopup: {
    borderRadius: 20,
    width: '90%',
    maxWidth: 480,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 12,
  },
  validationPopupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
  },
  validationPopupTitle: {
    fontSize: 26,
    fontWeight: '700',
  },
  validationPopupCloseButton: {
    padding: 4,
  },
  validationPopupContent: {
    padding: 20,
    alignItems: 'center',
  },
  validationPopupIcon: {
    marginBottom: 16,
  },
  validationPopupMessage: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 20,
  },
  validationHeroSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  validationHeroIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  validationHeroTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  validationHeroSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 18,
  },
  validationStepsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
    gap: 16,
  },
  validationStepHorizontal: {
    alignItems: 'center',
    flex: 1,
    paddingVertical: 8,
  },
  validationStepIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  validationStepContent: {
    alignItems: 'center',
  },
  validationStepTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'center',
  },
  validationStepDescription: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  validationErrorsContainer: {
    width: '100%',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  validationErrorsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  validationErrorsList: {
    width: '100%',
    gap: 8,
  },
  validationErrorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  validationErrorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  validationErrorText: {
    fontSize: 13,
    flex: 1,
  },
  validationPopupFooter: {
    padding: 20,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  validationPopupButton: {
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 40,
    minWidth: 140,
    alignItems: 'center',
  },
  validationPopupButtonText: {
    fontWeight: '700',
    fontSize: 18,
  },
}) 