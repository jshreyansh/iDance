import React, { useState, useRef, useEffect } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Platform,
  Alert,
  useWindowDimensions,
  ActivityIndicator,
  ScrollView,
} from 'react-native'
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av'
import { Screen } from '@/components/Screen'
import { useAppTheme } from '@/theme/context'
import { useNavigation, useRoute } from '@react-navigation/native'
import { MaterialIcons } from '@expo/vector-icons'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Slider from '@react-native-community/slider'
import { LinearGradient } from 'expo-linear-gradient'
import { Icon } from '@/components/Icon'
import { api } from '@/infra/api/api'
import * as tokenStorage from '@/infra/storage/tokenStorage'
import { ChallengeResultsScreen } from './ChallengeResultsScreen'
import { AnimatedLoadingScreen } from '@/components/AnimatedLoadingScreen'
import { realtimeFeedbackService, FeedbackState } from '@/services/realtimeFeedback'
import { NativeCamera } from '@/components/NativeCamera'

interface ChallengeRecordingScreenProps {
  navigation: any
  route: any
}

enum RecordingState {
  PREVIEW = 'preview',
  COUNTDOWN = 'countdown',
  RECORDING = 'recording',
  REVIEW = 'review',
  SUBMITTING = 'submitting'
}

interface VideoComparison {
  demoVideoUrl: string
  recordedVideoUrl: string
}

export const ChallengeRecordingScreen: React.FC<ChallengeRecordingScreenProps> = ({ navigation, route }) => {
  const { theme } = useAppTheme()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  
  // State management
  const [recordingState, setRecordingState] = useState<RecordingState>(RecordingState.PREVIEW)
  const [countdownNumber, setCountdownNumber] = useState<number>(5)
  const [isDemoPlaying, setIsDemoPlaying] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordedVideoUri, setRecordedVideoUri] = useState<string | null>(null)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [cameraAllowed, setCameraAllowed] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [recordingTime, setRecordingTime] = useState<number>(0)
  const [recordingTimer, setRecordingTimer] = useState<NodeJS.Timeout | null>(null)
  const [showComparisonModal, setShowComparisonModal] = useState(false)
  const [comparisonData, setComparisonData] = useState<VideoComparison | null>(null)
  const [isPlayingComparison, setIsPlayingComparison] = useState(false)
  const [comparisonCurrentTime, setComparisonCurrentTime] = useState(0)
  
  // Analysis states
  const [uploading, setUploading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<any>(null)
  const [showResults, setShowResults] = useState(false)
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null)
  
  // Practice scoring states
  const [practiceScoring, setPracticeScoring] = useState(false)
  const [practiceScore, setPracticeScore] = useState<any>(null)
  const [practiceScoreError, setPracticeScoreError] = useState<string | null>(null)
  const [scoringStep, setScoringStep] = useState<string>('Getting your score with AI...')
  
  // Speed control states
  const [playbackRate, setPlaybackRate] = useState(1.0)
  const [showSpeedSlider, setShowSpeedSlider] = useState(false)
  
  // View mode states - desktop defaults to split, mobile defaults to fullDemo
  const [viewMode, setViewMode] = useState<'split' | 'fullDemo'>(isDesktop ? 'split' : 'fullDemo')
  
  // Comparison modal layout states - desktop defaults to horizontal, mobile defaults to vertical
  const [comparisonLayout, setComparisonLayout] = useState<'vertical' | 'horizontal'>(isDesktop ? 'horizontal' : 'vertical')

  // On-Device Real-Time Feedback
  const [onDeviceFeedbackEnabled, setOnDeviceFeedbackEnabled] = useState(false)
  const [onDeviceScore, setOnDeviceScore] = useState<number>(0)
  const [onDeviceFeedback, setOnDeviceFeedback] = useState<FeedbackState | null>(null)
  const [feedbackInitialized, setFeedbackInitialized] = useState(false)
  const [feedbackError, setFeedbackError] = useState<string>('')
  const [showGreatFeedback, setShowGreatFeedback] = useState<boolean>(false)

  // Refs
  const demoVideoRef = useRef<Video>(null)
  const cameraVideoRef = useRef<HTMLVideoElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordedChunksRef = useRef<Blob[]>([])
  const comparisonDemoVideoRef = useRef<Video>(null)
  const comparisonRecordedVideoRef = useRef<HTMLVideoElement>(null)
  const frameProcessingRef = useRef<number | undefined>(undefined)
  const nativeCameraRef = useRef<any>(null)
  
  // Get challenge data from route params
  const challengeData = route.params?.challenge || {
    _id: '1',
    title: 'Dance Challenge',
    description: 'Follow the dance moves in the demo video',
    demoVideoURL: 'https://example.com/demo-video.mp4'
  }

  // Cleanup on component unmount
  useEffect(() => {
    return () => {
      // Cleanup on-device feedback service
      realtimeFeedbackService.dispose()
      if (frameProcessingRef.current) {
        cancelAnimationFrame(frameProcessingRef.current)
      }
    }
  }, [])

  // Initialize on-device real-time feedback service
  useEffect(() => {
    const initOnDeviceFeedback = async () => {
      try {
        console.log('🚀 Initializing on-device real-time feedback...')
        setFeedbackError('')

        if (Platform.OS === 'web') {
          // Web: Load reference video from URL
          const refVideo = document.createElement('video')
          refVideo.src = challengeData.demoVideoURL
          refVideo.crossOrigin = 'anonymous'
          refVideo.load()

          await new Promise<void>((resolve, reject) => {
            refVideo.onloadeddata = () => resolve()
            refVideo.onerror = () => reject(new Error('Failed to load reference video'))
          })

          await realtimeFeedbackService.initialize(refVideo, {
            windowSize: 30,
            smoothingFactor: 0.3,
            minConfidence: 0.5,
            targetFPS: 30,
          })
        } else {
          // Native: Use expo-av to load reference video
          console.log('📱 Loading reference video for native...')
          
          try {
            // Create a temporary Video component to extract frames
            const { Video: AVVideo } = await import('expo-av')
            
            // Initialize with the demo video URL
            // The service will extract reference poses during recording
            await realtimeFeedbackService.initialize(challengeData.demoVideoURL, {
              windowSize: 30,
              smoothingFactor: 0.3,
              minConfidence: 0.5,
              targetFPS: 30,
            })
            
            console.log('✅ Native pose detection ready with VisionCamera + MLKit')
          } catch (error) {
            console.warn('⚠️ Could not load reference video on native:', error)
            // Continue without reference video - feedback will still work but be less accurate
          }
          
          setFeedbackInitialized(true)
        }

        // Register callback for score updates
        realtimeFeedbackService.onFeedback((feedback) => {
          setOnDeviceFeedback(feedback)
          setOnDeviceScore(feedback.currentScore)
        })

        setFeedbackInitialized(true)
        console.log('✅ On-device feedback initialized successfully')
      } catch (error) {
        console.error('❌ Failed to initialize on-device feedback:', error)
        setFeedbackError(error instanceof Error ? error.message : 'Initialization failed')
      }
    }

    initOnDeviceFeedback()
  }, [challengeData.demoVideoURL])

  // Camera setup for web and native
  useEffect(() => {
    const setupCamera = async () => {
      if (Platform.OS === 'web') {
        // Web: Use MediaDevices API
        navigator.mediaDevices.getUserMedia({ 
          video: { 
            aspectRatio: 9/16,
            width: { ideal: 1280 },
            height: { ideal: 720 }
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
        // Native: Request VisionCamera permissions
        try {
          const { Camera } = await import('react-native-vision-camera')
          const cameraPermission = await Camera.getCameraPermissionStatus()
          
          if (cameraPermission === 'not-determined') {
            const newPermission = await Camera.requestCameraPermission()
            if (newPermission === 'granted') {
              setCameraAllowed(true)
              setCameraStream({} as MediaStream) // Dummy stream for state consistency
            } else {
              setCameraAllowed(false)
              setCameraError('Camera permission denied')
            }
          } else if (cameraPermission === 'granted') {
            setCameraAllowed(true)
            setCameraStream({} as MediaStream) // Dummy stream for state consistency
          } else {
            setCameraAllowed(false)
            setCameraError('Camera permission denied. Please enable in settings.')
          }
        } catch (error) {
          console.error('Camera permission error:', error)
          setCameraError('Failed to request camera permissions')
        }
      }
    }

    setupCamera()
  }, [])

  // Update camera video when stream changes
  useEffect(() => {
    if (cameraAllowed && cameraVideoRef.current && cameraStream) {
      cameraVideoRef.current.srcObject = cameraStream
      if (isRecording) {
        cameraVideoRef.current.play()
      }
    }
  }, [cameraAllowed, cameraStream, isRecording])

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (recordingTimer) {
        clearInterval(recordingTimer)
      }
    }
  }, [recordingTimer])

  // Cleanup camera stream when component unmounts or user navigates away
  useEffect(() => {
    return () => {
      console.log('🎥 Cleaning up camera stream...')
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => {
          track.stop()
          console.log('📹 Camera track stopped:', track.kind)
        })
        setCameraStream(null)
        setCameraAllowed(false)
      }
    }
  }, [])

  // Also cleanup camera when navigation changes (user goes back)
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e: any) => {
      console.log('🎥 Navigation beforeRemove - cleaning up camera...')
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => {
          track.stop()
          console.log('📹 Camera track stopped on navigation:', track.kind)
        })
        setCameraStream(null)
        setCameraAllowed(false)
      }
    })

    return unsubscribe
  }, [navigation, cameraStream])

  // Handle browser tab focus/blur for camera cleanup
  useEffect(() => {
    if (Platform.OS === 'web') {
      const handleVisibilityChange = () => {
        if (document.hidden && cameraStream) {
          console.log('🎥 Tab hidden - pausing camera...')
          // Pause camera when tab is hidden
          if (cameraVideoRef.current) {
            cameraVideoRef.current.pause()
          }
        } else if (!document.hidden && cameraStream && !isRecording) {
          console.log('🎥 Tab visible - resuming camera...')
          // Resume camera when tab is visible (only if not recording)
          if (cameraVideoRef.current) {
            cameraVideoRef.current.play()
          }
        }
      }

      document.addEventListener('visibilitychange', handleVisibilityChange)
      
      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange)
      }
    }
    return undefined
  }, [cameraStream, isRecording])

  // Update web video playback rate when it changes (only for demo video)
  useEffect(() => {
    if (Platform.OS === 'web' && comparisonRecordedVideoRef.current) {
      // Keep recorded video at normal speed (1.0x)
      comparisonRecordedVideoRef.current.playbackRate = 1.0
    }
  }, [playbackRate])

  // Ensure correct default view mode based on screen size
  useEffect(() => {
    if (isDesktop && viewMode === 'fullDemo') {
      setViewMode('split')
    } else if (!isDesktop && recordingState === RecordingState.PREVIEW) {
      // Mobile can stay in either mode, but default to fullDemo
    }
  }, [isDesktop])

  // Countdown function
  const startCountdown = async () => {
    setRecordingState(RecordingState.COUNTDOWN)
    
    for (let i = 5; i <=8; i++) {
      setCountdownNumber(i)
      // Play countdown audio (you can add actual audio files)
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
      
    // Start recording and demo video
    startRecording()
  }
      


  // Start recording
  const startRecording = async () => {
    if (!cameraStream) {
      Alert.alert('Error', 'Camera not available')
      return
    }

    setRecordingState(RecordingState.RECORDING)
    setIsRecording(true)
    recordedChunksRef.current = []
    setRecordingTime(0)
    
    // Reset scoring state
    setShowGreatFeedback(false)

    // Start demo video
    demoVideoRef.current?.playAsync()
    setIsDemoPlaying(true)

    // Start recording timer
    const timer = setInterval(() => {
      setRecordingTime(prev => prev + 1)
    }, 1000)
    setRecordingTimer(timer)

    // Start on-device real-time feedback if enabled
    if (onDeviceFeedbackEnabled && feedbackInitialized) {
      console.log('🎯 Starting on-device real-time feedback...')
      realtimeFeedbackService.start()
      if (Platform.OS === 'web') {
        startFrameProcessing()
      }
      // On native, frame processing happens in NativeCamera component
    }

    // Start recording
    if (Platform.OS === 'web') {
      // Web: Use MediaRecorder
      const mediaRecorder = new MediaRecorder(cameraStream, {
        mimeType: 'video/webm;codecs=vp9'
      })
      
      mediaRecorderRef.current = mediaRecorder
      
      mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = () => {
        const recordedBlob = new Blob(recordedChunksRef.current, { type: 'video/webm' })
        const videoUrl = URL.createObjectURL(recordedBlob)
        setRecordedVideoUri(videoUrl)
        setIsRecording(false)
        setIsDemoPlaying(false)
        
        // Clear timer
        if (recordingTimer) {
          clearInterval(recordingTimer)
          setRecordingTimer(null)
        }
        setRecordingTime(0)
        
        console.log(`✅ Recording stopped.`)
        
        // Show comparison modal
        setComparisonData({
          demoVideoUrl: challengeData.demoVideoURL,
          recordedVideoUrl: videoUrl
        })
        setShowComparisonModal(true)
      }
      
      mediaRecorder.start()
    } else {
      // Native: Use VisionCamera recording
      try {
        await nativeCameraRef.current?.startRecording()
      } catch (error) {
        console.error('❌ Failed to start native recording:', error)
        Alert.alert('Recording Error', 'Could not start video recording')
      }
    }
  }

  // Start processing camera frames for on-device feedback
  const startFrameProcessing = () => {
    const processFrame = async () => {
      if (!isRecording || !onDeviceFeedbackEnabled || !cameraVideoRef.current) {
        return
      }

      try {
        const timestamp = Date.now()
        await realtimeFeedbackService.processFrame(cameraVideoRef.current, timestamp)
      } catch (error) {
        console.error('❌ Frame processing error:', error)
      }

      // Continue processing if still recording
      if (isRecording && onDeviceFeedbackEnabled) {
        frameProcessingRef.current = requestAnimationFrame(processFrame)
      }
    }

    processFrame()
  }

  // Stop frame processing
  const stopFrameProcessing = () => {
    if (frameProcessingRef.current) {
      cancelAnimationFrame(frameProcessingRef.current)
      frameProcessingRef.current = undefined
    }
    realtimeFeedbackService.stop()
  }

  // Stop recording manually
  const stopRecording = async () => {
    if (Platform.OS === 'web') {
      if (mediaRecorderRef.current && isRecording) {
        mediaRecorderRef.current.stop()
      }
    } else {
      // Native: Stop VisionCamera recording
      try {
        await nativeCameraRef.current?.stopRecording()
      } catch (error) {
        console.error('❌ Failed to stop native recording:', error)
      }
    }
    
    // Stop on-device feedback if active
    if (onDeviceFeedbackEnabled) {
      if (Platform.OS === 'web') {
        stopFrameProcessing()
      }
      // Native frame processing stops automatically when NativeCamera isActive=false
    }
    
    // Clear timer
    if (recordingTimer) {
      clearInterval(recordingTimer)
      setRecordingTimer(null)
    }
    setRecordingTime(0)
  }

  // Handle native recording finished
  const handleNativeRecordingFinished = (videoPath: string) => {
    console.log('✅ Native recording finished:', videoPath)
    setRecordedVideoUri(`file://${videoPath}`)
    setIsRecording(false)
    setIsDemoPlaying(false)
    
    // Clear timer
    if (recordingTimer) {
      clearInterval(recordingTimer)
      setRecordingTimer(null)
    }
    setRecordingTime(0)
    
    // Show comparison modal
    setComparisonData({
      demoVideoUrl: challengeData.demoVideoURL,
      recordedVideoUrl: `file://${videoPath}`
    })
    setShowComparisonModal(true)
  }

  // Handle native recording error
  const handleNativeRecordingError = (error: Error) => {
    console.error('❌ Native recording error:', error)
    Alert.alert('Recording Error', error.message)
    setIsRecording(false)
  }

  // Format time for display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Speed control functions
  const handleSpeedChange = () => {
    setShowSpeedSlider(!showSpeedSlider)
  }

  const handleSpeedSliderChange = async (value: number) => {
    setPlaybackRate(value)
    // Apply the speed change to the demo video
    if (demoVideoRef.current) {
      try {
        await demoVideoRef.current.setRateAsync(value, true)
      } catch (error) {
        console.error('Failed to set video rate:', error)
      }
    }
  }

  // View mode toggle function
  const toggleViewMode = () => {
    setViewMode(prevMode => prevMode === 'split' ? 'fullDemo' : 'split')
  }

  // Comparison layout toggle function
  const toggleComparisonLayout = () => {
    setComparisonLayout(prevLayout => prevLayout === 'vertical' ? 'horizontal' : 'vertical')
  }

  // Synchronized playback controls for comparison modal
  const handleSyncPlay = async () => {
    try {
      setIsPlayingComparison(true)
      
      // Play demo video
      if (comparisonDemoVideoRef.current) {
        await comparisonDemoVideoRef.current.setRateAsync(playbackRate, true)
        await comparisonDemoVideoRef.current.playAsync()
      }
      
      // Play recorded video (web) - always at normal speed
      if (Platform.OS === 'web' && comparisonRecordedVideoRef.current) {
        comparisonRecordedVideoRef.current.playbackRate = 1.0
        comparisonRecordedVideoRef.current.play()
      }
    } catch (error) {
      console.error('Error playing videos:', error)
    }
  }

  const handleSyncPause = async () => {
    try {
      setIsPlayingComparison(false)
      
      // Pause demo video
      if (comparisonDemoVideoRef.current) {
        await comparisonDemoVideoRef.current.pauseAsync()
      }
      
      // Pause recorded video (web)
      if (Platform.OS === 'web' && comparisonRecordedVideoRef.current) {
        comparisonRecordedVideoRef.current.pause()
      }
    } catch (error) {
      console.error('Error pausing videos:', error)
    }
  }

  const handleSyncSeek = async (timeSeconds: number) => {
    try {
      const timeMillis = timeSeconds * 1000
      
      // Seek demo video
      if (comparisonDemoVideoRef.current) {
        await comparisonDemoVideoRef.current.setPositionAsync(timeMillis)
        await comparisonDemoVideoRef.current.setRateAsync(playbackRate, true)
      }
      
      // Seek recorded video (web) - always at normal speed
      if (Platform.OS === 'web' && comparisonRecordedVideoRef.current) {
        comparisonRecordedVideoRef.current.currentTime = timeSeconds
        comparisonRecordedVideoRef.current.playbackRate = 1.0
      }
      
      setComparisonCurrentTime(timeSeconds)
    } catch (error) {
      console.error('Error seeking videos:', error)
    }
  }

  const handleSyncToggle = () => {
    if (isPlayingComparison) {
      handleSyncPause()
    } else {
      handleSyncPlay()
    }
  }

  // Helper function to cleanup camera
  const cleanupCamera = () => {
    console.log('🎥 Manually cleaning up camera stream...')
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => {
        track.stop()
        console.log('📹 Camera track stopped manually:', track.kind)
      })
      setCameraStream(null)
      setCameraAllowed(false)
      setCameraError(null)
    }
  }

  // Step 1: Get upload URL
  const getUploadUrl = async () => {
    try {
      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      const fileSizeMB = 10 // Approximate size for recorded video
      const fileExtension = 'webm'
      
      const response = await api.post('/api/s3/upload/challenge-video', {
        challenge_id: challengeData._id,
        file_extension: fileExtension,
        content_type: 'video/webm',
        file_size_mb: fileSizeMB
      }, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.status === 200 && response.data) {
        return response.data
      } else {
        throw new Error(response.data?.message || 'Failed to get upload URL')
      }
    } catch (error) {
      console.error('Get upload URL error:', error)
      throw error
    }
  }

  // Step 2: Upload video to S3
  const uploadVideoToS3 = async (uploadUrl: string, videoBlob: Blob) => {
    try {
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'video/webm',
        },
        body: videoBlob
      })

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.status}`)
      }

      return true
    } catch (error) {
      console.error('Upload to S3 error:', error)
      throw error
    }
  }

  // Step 3: Submit challenge for analysis
  const submitChallengeForAnalysis = async (fileUrl: string) => {
    try {
      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      console.log('Submitting recorded challenge for analysis...')
      const response = await api.post(`/api/challenges/${challengeData._id}/submit-unified`, {
        video_file: fileUrl,
        metadata: {
          caption: "My recorded dance challenge attempt!",
          tags: ["freestyle", "challenge", "dance", "recorded"],
          location: "Unknown",
          isPublic: false,
          sharedToFeed: false,
          highlightText: "Check out my recorded moves!"
        }
      }, {
        headers: {
          'Authorization': `Bearer ${token}`
        },
        timeout: 300000, // 5 minutes timeout for analysis
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      })

      if (response.status === 200 && response.data) {
        return response.data
      } else {
        throw new Error(response.data?.message || 'Failed to submit challenge')
      }
    } catch (error: any) {
      console.error('Submit challenge error:', error)
      
      // Handle 400 response - already submitted
      if (error.response?.status === 400) {
        throw new Error('Already submitted the entry')
      }
      
      // Handle specific timeout errors
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        throw new Error('Analysis is taking longer than expected. Please check back later.')
      }
      
      // Handle network errors
      if (error.message?.includes('Network Error') || error.code === 'NETWORK_ERROR') {
        throw new Error('Network connection lost. Please check your internet and try again.')
      }
      
      throw error
    }
  }

  // Practice scoring function
  const scorePracticeAttempt = async () => {
    if (!recordedVideoUri) {
      setPracticeScoreError('No recorded video available')
      return
    }

    let stepInterval: NodeJS.Timeout | null = null

    try {
      setPracticeScoring(true)
      setPracticeScoreError(null)
      setPracticeScore(null)
      
      // Update scoring step messages
      const scoringSteps = [
        'Getting your score with AI...',
        'Rhythm AI getting your rhythm...',
        'Evaluating technique...',
        'Calculating final score...'
      ]
      
      let stepIndex = 0
      stepInterval = setInterval(() => {
        if (stepIndex < scoringSteps.length - 1) {
          stepIndex++
          setScoringStep(scoringSteps[stepIndex])
        }
      }, 2000)

      // Convert blob URL to file
      const response = await fetch(recordedVideoUri)
      const blob = await response.blob()
      
      // Create form data
      const formData = new FormData()
      
      // For web platform, we need to handle the blob differently
      if (Platform.OS === 'web') {
        formData.append('practice_video', blob, 'practice_attempt.webm')
      } else {
        formData.append('practice_video', {
          uri: recordedVideoUri,
          type: 'video/webm',
          name: 'practice_attempt.webm'
        } as any)
      }

      // Get token
      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      // Call practice scoring API
      const scoreResponse = await api.post(
        `/api/challenges/${challengeData._id}/practice-score`,
        formData,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'multipart/form-data',
          },
          timeout: 120000, // 2 minutes timeout for practice scoring
        }
      )

      if (stepInterval) {
        clearInterval(stepInterval)
      }
      
      if (scoreResponse.status === 200 && scoreResponse.data) {
        setPracticeScore(scoreResponse.data)
        console.log('Practice score received:', scoreResponse.data)
      } else {
        throw new Error(scoreResponse.data?.message || 'Failed to score practice attempt')
      }

    } catch (error: any) {
      console.error('Practice scoring error:', error)
      if (stepInterval) {
        clearInterval(stepInterval)
      }
      
      let errorMessage = 'Failed to score practice attempt'
      
      if (error.response?.status === 400) {
        errorMessage = 'Invalid video format or size'
      } else if (error.response?.status === 401) {
        errorMessage = 'Authentication required'
      } else if (error.response?.status === 404) {
        errorMessage = 'Challenge not found'
      } else if (error.message?.includes('timeout')) {
        errorMessage = 'Scoring is taking longer than expected'
      } else if (error.message?.includes('Network')) {
        errorMessage = 'Network connection lost'
      } else {
        errorMessage = error.message || 'Unknown error occurred'
      }
      
      setPracticeScoreError(errorMessage)
    } finally {
      setPracticeScoring(false)
    }
  }

  // Handle demo video end
  const handleDemoVideoEnd = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
    }
  }

  // Retake recording
  const handleRetake = () => {
    // Reset comparison state
    setShowComparisonModal(false)
    setComparisonData(null)
    setIsPlayingComparison(false)
    setComparisonCurrentTime(0)
    
    // Reset practice scoring state
    setPracticeScoring(false)
    setPracticeScore(null)
    setPracticeScoreError(null)
    setScoringStep('Getting your score with AI...')
    
    // Reset recording state
    setRecordedVideoUri(null)
    recordedChunksRef.current = []
    setIsDemoPlaying(false)
    setIsRecording(false)
    setRecordingState(RecordingState.PREVIEW)
  }

  // Submit recording
  const handleSubmit = async () => {
    if (!recordedVideoUri) {
      Alert.alert('Error', 'No recorded video to submit')
      return
    }

    setRecordingState(RecordingState.SUBMITTING)
    setShowComparisonModal(false)
    setUploading(true)
    setAnalyzing(false)
    setAnalysisResult(null)
    
    try {
      // Convert blob to file for upload
      const response = await fetch(recordedVideoUri)
      const blob = await response.blob()

      // Step 1: Get upload URL
      console.log('Step 1: Getting upload URL...')
      const uploadData = await getUploadUrl()
      console.log('Upload URL received:', uploadData.upload_url)

      // Step 2: Upload video to S3
      console.log('Step 2: Uploading recorded video to S3...')
      await uploadVideoToS3(uploadData.upload_url, blob)
      console.log('Recorded video uploaded successfully')
      
      // Store the uploaded video URL for display in results
      setUploadedVideoUrl(uploadData.file_url)

      setUploading(false)
      setAnalyzing(false)

      // ============================================
      // COMMENTED OUT: Backend scoring (using real-time scoring instead)
      // ============================================
      /*
      // Step 3: Submit for analysis (this can take several minutes)
      console.log('Step 3: Submitting recorded video for analysis...')
      console.log('⚠️ Analysis may take 2-5 minutes. Please wait...')
      
      const analysisData = await submitChallengeForAnalysis(uploadData.file_url)
      console.log('Analysis completed:', analysisData)

      // Format the analysis result for display
      const formattedResult = {
        score: analysisData.analysis.score,
        accuracy: analysisData.analysis.breakdown.balance + analysisData.analysis.breakdown.rhythm,
        rhythm: analysisData.analysis.breakdown.rhythm,
        technique: analysisData.analysis.breakdown.smoothness,
        creativity: analysisData.analysis.breakdown.creativity,
        feedback: analysisData.analysis.feedback.split('. ').filter((item: string) => item.trim()),
        badges: ['Challenge Completed', 'Analysis Done', 'Score Achieved'],
        totalTime: recordingTime,
        caloriesBurned: Math.floor(Math.random() * 200) + 50,
        breakdown: analysisData.analysis.breakdown,
        confidence: analysisData.analysis.confidence,
        submissionId: analysisData._id
      }
      */

      // ============================================
      // Use on-device real-time scoring results
      // ============================================
      const finalScore = onDeviceScore || 0
      const frameCount = onDeviceFeedback?.frameCount || 0
      
      const formattedResult = {
        score: Math.round(finalScore),
        accuracy: Math.round(finalScore * 0.4), // Approximate breakdown
        rhythm: Math.round(finalScore * 0.3),
        technique: Math.round(finalScore * 0.2),
        creativity: Math.round(finalScore * 0.1),
        feedback: [
          finalScore >= 90 ? 'Perfect performance! You matched the moves incredibly well!' :
          finalScore >= 80 ? 'Great job! Your timing and movements were excellent.' :
          finalScore >= 70 ? 'Good effort! Keep practicing to improve your score.' :
          finalScore >= 60 ? 'Nice try! Focus on matching the timing more closely.' :
          'Keep practicing! Watch the demo video and try to follow along more closely.',
          frameCount > 0 ? `Analyzed ${frameCount} frames with on-device AI` : 'Completed dance challenge'
        ].filter(item => item.trim()),
        badges: [
          'Challenge Completed',
          finalScore >= 80 ? 'Great Performance' : 'Analysis Done',
          'On-Device AI Scoring'
        ],
        totalTime: recordingTime,
        caloriesBurned: Math.floor(recordingTime * 5), // Approximate
        breakdown: {
          balance: Math.round(finalScore * 0.4),
          rhythm: Math.round(finalScore * 0.3),
          smoothness: Math.round(finalScore * 0.2),
          creativity: Math.round(finalScore * 0.1),
        },
        confidence: onDeviceFeedback?.confidence || 0.95,
        submissionId: uploadData.file_key || 'on-device-realtime-score'
      }
      
      setAnalysisResult(formattedResult)
      
      // Show results screen
      setShowResults(true)
      
    } catch (error: any) {
      console.error('Upload/Analysis error:', error)
      
      let errorMessage = 'Failed to upload or analyze video'
      
      // Handle already submitted case
      if (error.message?.includes('Already submitted the entry')) {
        errorMessage = 'You have already submitted an entry for this challenge.'
      } else if (error.message?.includes('timeout') || error.message?.includes('longer than expected')) {
        errorMessage = 'Analysis is taking longer than expected. Your video has been uploaded and is being processed. You can check back later for results.'
      } else if (error.message?.includes('Network')) {
        errorMessage = 'Network connection lost. Please check your internet and try again.'
      } else {
        errorMessage = `Failed to upload or analyze video: ${error.message}`
      }
      
      Alert.alert('Error', errorMessage)
      setUploading(false)
      setAnalyzing(false)
      setRecordingState(RecordingState.PREVIEW)
    }
  }

  // Handle results
  const handleCloseResults = () => {
    setShowResults(false)
    // Cleanup camera before navigation
    cleanupCamera()
    navigation.goBack()
  }

  const handleShareResults = () => {
    if (!analysisResult) return
    
    console.log('🔍 ShareResults - Data being passed:', {
      challengeData,
      analysisResult,
      score: analysisResult.score,
      breakdown: analysisResult.breakdown
    })
    
    // Close the results modal first
    setShowResults(false)
    
    // Navigate to AddChallengeDetails screen
    setTimeout(() => {
      (navigation as any).navigate('AddChallengeDetails', {
        challengeData,
        analysisResult
      })
    }, 100)
  }

  const handleNewChallenge = () => {
    setShowResults(false)
    // Cleanup camera before navigation
    cleanupCamera()
    navigation.goBack()
  }

  // Handle back navigation
  const handleBackPress = () => {
    if (isRecording) {
      Alert.alert(
        'Stop Recording?',
        'Are you sure you want to stop recording? Your progress will be lost.',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Stop', 
            style: 'destructive',
            onPress: () => {
              if (mediaRecorderRef.current) {
                mediaRecorderRef.current.stop()
              }
              // Cleanup camera before navigation
              cleanupCamera()
              navigation.goBack()
            }
          }
        ]
      )
    } else {
      // Cleanup camera before navigation
      cleanupCamera()
      navigation.goBack()
    }
  }

  const renderCountdown = () => {
    if (recordingState !== RecordingState.COUNTDOWN) return null

    return (
      <View style={[styles.countdownOverlay, { backgroundColor: theme.colors.background + 'E6' }]}>
        <View style={[styles.countdownContainer, { backgroundColor: theme.colors.tint }]}>
          <Text style={[styles.countdownNumber, { color: theme.colors.palette.neutral100 }]}>
            {countdownNumber}
          </Text>
        </View>
      </View>
    )
  }

  const renderVideoPreview = () => {
    // Review state - show recorded video alongside demo video
    if (recordingState === RecordingState.REVIEW && recordedVideoUri) {
      return (
        <View style={isDesktop ? styles.desktopVideoContainer : styles.mobileVideoContainer}>
          {/* Demo Video */}
          <View style={[styles.videoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <Text style={[styles.videoLabel, { color: theme.colors.text }]}>Demo Video</Text>
            {challengeData.demoVideoURL && (challengeData.demoVideoURL.includes('.mp4') || challengeData.demoVideoURL.includes('.mov') || challengeData.demoVideoURL.includes('.webm')) ? (
              <>
                <Video
                  ref={demoVideoRef}
                  source={{ uri: challengeData.demoVideoURL }}
                  style={styles.video}
                  resizeMode={ResizeMode.CONTAIN}
                  shouldPlay={false}
                  isMuted={false}
                  isLooping={false}
                  // iOS Safari compatibility
                  shouldCorrectPitch={true}
                  onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
                    if (status.isLoaded && status.didJustFinish) {
                      handleDemoVideoEnd()
                    }
                  }}
                />
              </>
            ) : (
              <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <MaterialIcons name="videocam" size={32} color={theme.colors.textDim} />
                <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Demo Video</Text>
              </View>
            )}
          </View>

          {/* Recorded Video */}
          <View style={[styles.videoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <Text style={[styles.videoLabel, { color: theme.colors.text }]}>Your Recording</Text>
            {Platform.OS === 'web' ? (
              <video
                src={recordedVideoUri}
                style={styles.video}
                controls
                playsInline
              />
            ) : (
              <Video
                source={{ uri: recordedVideoUri }}
                style={styles.video}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                useNativeControls
                // iOS Safari compatibility
                shouldCorrectPitch={true}
              />
            )}
          </View>
        </View>
      )
    }

    // Preview state - show demo video and camera preview based on view mode
    // Split view - both videos visible
    if (viewMode === 'split') {
      return (
        <View style={isDesktop ? styles.desktopVideoContainer : styles.mobileVideoContainer}>
          {/* Demo Video */}
          <View style={[styles.videoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <Text style={[styles.videoLabel, { color: theme.colors.text }]}>Demo Video</Text>
            {challengeData.demoVideoURL && (challengeData.demoVideoURL.includes('.mp4') || challengeData.demoVideoURL.includes('.mov') || challengeData.demoVideoURL.includes('.webm')) ? (
              <>
                <Video
                  ref={demoVideoRef}
                  source={{ uri: challengeData.demoVideoURL }}
                  style={styles.video}
                  resizeMode={ResizeMode.CONTAIN}
                  shouldPlay={false}
                  isMuted={recordingState !== RecordingState.RECORDING}
                  isLooping={false}
                  rate={playbackRate}
                  // iOS Safari compatibility
                  shouldCorrectPitch={true}
                  onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
                    if (status.isLoaded && status.didJustFinish) {
                      handleDemoVideoEnd()
                    }
                  }}
                />
              </>
            ) : (
              <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <MaterialIcons name="videocam" size={32} color={theme.colors.textDim} />
                <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Demo Video</Text>
              </View>
            )}
          </View>

          {/* Camera Preview */}
          <View style={[styles.videoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <Text style={[styles.videoLabel, { color: theme.colors.text }]}>Camera Preview</Text>
            {cameraError ? (
              <View style={styles.cameraError}>
                <MaterialIcons name="videocam-off" size={48} color={theme.colors.error} />
                <Text style={[styles.cameraErrorText, { color: theme.colors.error }]}>
                  {cameraError}
                </Text>
              </View>
            ) : cameraStream ? (
              Platform.OS === 'web' ? (
                <video
                  ref={cameraVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={styles.video}
                />
              ) : (
                <NativeCamera
                  ref={nativeCameraRef}
                  isActive={true}
                  onPoseDetected={(pose) => {
                    if (onDeviceFeedbackEnabled && isRecording) {
                      realtimeFeedbackService.processFrame(pose, Date.now())
                    }
                  }}
                  onRecordingFinished={handleNativeRecordingFinished}
                  onRecordingError={handleNativeRecordingError}
                  targetFPS={30}
                />
              )
            ) : (
              <View style={styles.cameraLoading}>
                <ActivityIndicator size="large" color={theme.colors.tint} />
                <Text style={[styles.cameraLoadingText, { color: theme.colors.text }]}>
                  Loading camera...
                </Text>
              </View>
            )}
          </View>
        </View>
      )
    }

    // Full demo view - demo video takes full height
    return (
      <View style={styles.fullDemoContainer}>
        {/* Full Height Demo Video */}
        <View style={[styles.fullDemoVideoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
          <Text style={[styles.videoLabel, { color: theme.colors.text }]}>Demo Video</Text>
          {challengeData.demoVideoURL && (challengeData.demoVideoURL.includes('.mp4') || challengeData.demoVideoURL.includes('.mov') || challengeData.demoVideoURL.includes('.webm')) ? (
            <>
              <Video
                ref={demoVideoRef}
                source={{ uri: challengeData.demoVideoURL }}
                style={styles.video}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                isMuted={recordingState !== RecordingState.RECORDING}
                isLooping={false}
                rate={playbackRate}
                // iOS Safari compatibility
                shouldCorrectPitch={true}
                onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
                  if (status.isLoaded && status.didJustFinish) {
                    handleDemoVideoEnd()
                  }
                }}
              />
            </>
          ) : (
            <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <MaterialIcons name="videocam" size={32} color={theme.colors.textDim} />
              <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Demo Video</Text>
            </View>
          )}
        </View>

        {/* Minimized Camera Preview */}
        <View style={[styles.miniCameraPreview, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
          <Text style={[styles.miniCameraLabel, { color: theme.colors.text }]}>Camera</Text>
          {cameraError ? (
            <MaterialIcons name="videocam-off" size={24} color={theme.colors.error} />
          ) : cameraStream ? (
            Platform.OS === 'web' ? (
              <video
                ref={cameraVideoRef}
                autoPlay
                playsInline
                muted
                style={styles.miniVideo}
              />
            ) : (
              <NativeCamera
                ref={nativeCameraRef}
                isActive={true}
                onPoseDetected={(pose) => {
                  if (onDeviceFeedbackEnabled && isRecording) {
                    realtimeFeedbackService.processFrame(pose, Date.now())
                  }
                }}
                onRecordingFinished={handleNativeRecordingFinished}
                onRecordingError={handleNativeRecordingError}
                targetFPS={30}
              />
            )
          ) : (
            <ActivityIndicator size="small" color={theme.colors.tint} />
          )}
        </View>
      </View>
    )
  }

  const renderControls = () => {
    return (
      <View style={[styles.controlsContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
                <TouchableOpacity 
          style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
          onPress={handleBackPress}
                >
          <MaterialIcons name="close" size={24} color={theme.colors.text} />
          <Text style={[styles.controlButtonText, { color: theme.colors.text }]}>Cancel</Text>
                </TouchableOpacity>

        {/* View Mode Toggle Button - Only show in PREVIEW state and on mobile */}
        {recordingState === RecordingState.PREVIEW && !isDesktop && (
          <TouchableOpacity 
            style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
            onPress={toggleViewMode}
          >
            <MaterialIcons 
              name={viewMode === 'split' ? 'view-agenda' : 'fullscreen'} 
              size={24} 
              color={theme.colors.text} 
            />
            <Text style={[styles.controlButtonText, { color: theme.colors.text }]}>
              {viewMode === 'split' ? 'Split' : 'Full'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Speed Control Button - Only show in PREVIEW state */}
        {recordingState === RecordingState.PREVIEW && (
          <TouchableOpacity 
            style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
            onPress={handleSpeedChange}
          >
            <MaterialIcons name="speed" size={24} color={showSpeedSlider ? theme.colors.tint : theme.colors.text} />
            <Text style={[styles.controlButtonText, { color: showSpeedSlider ? theme.colors.tint : theme.colors.text }]}>
              {playbackRate.toFixed(1)}x
            </Text>
          </TouchableOpacity>
        )}

        {/* Real-Time Feedback Toggle - Show on all platforms */}
        {recordingState === RecordingState.PREVIEW && (
          <TouchableOpacity 
            style={[
              styles.controlButton, 
              { 
                backgroundColor: onDeviceFeedbackEnabled ? theme.colors.tint : theme.colors.background, 
                borderColor: onDeviceFeedbackEnabled ? theme.colors.tint : theme.colors.border 
              }
            ]}
            onPress={() => setOnDeviceFeedbackEnabled(!onDeviceFeedbackEnabled)}
            disabled={!feedbackInitialized}
          >
            <MaterialIcons 
              name={onDeviceFeedbackEnabled ? "visibility" : "visibility-off"} 
              size={24} 
              color={onDeviceFeedbackEnabled ? theme.colors.palette.neutral100 : theme.colors.text} 
            />
            <Text style={[
              styles.controlButtonText, 
              { color: onDeviceFeedbackEnabled ? theme.colors.palette.neutral100 : theme.colors.text }
            ]}>
              {feedbackInitialized ? (onDeviceFeedbackEnabled ? 'Live Feedback ON' : 'Live Feedback') : 'Loading...'}
            </Text>
          </TouchableOpacity>
        )}

        {recordingState === RecordingState.PREVIEW && (
                <TouchableOpacity 
            style={[styles.controlButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]}
            onPress={startCountdown}
            disabled={!cameraAllowed}
                >
            <MaterialIcons name="fiber-manual-record" size={24} color={theme.colors.palette.neutral100} />
            <Text style={[styles.controlButtonText, { color: theme.colors.palette.neutral100 }]}>Start</Text>
                </TouchableOpacity>
        )}

        {recordingState === RecordingState.RECORDING && (
            <TouchableOpacity 
            style={[styles.controlButton, { backgroundColor: theme.colors.error, borderColor: theme.colors.error }]}
            onPress={stopRecording}
          >
            <MaterialIcons name="stop" size={24} color={theme.colors.palette.neutral100} />
            <Text style={[styles.controlButtonText, { color: theme.colors.palette.neutral100 }]}>Stop</Text>
            </TouchableOpacity>
        )}



        {recordingState === RecordingState.SUBMITTING && (
          <View style={styles.submittingContainer}>
            <ActivityIndicator size="small" color={theme.colors.tint} />
            <Text style={[styles.submittingText, { color: theme.colors.text }]}>Submitting...</Text>
          </View>
        )}
        </View>
    )
  }

  // Helper function to get score color
  const getScoreColor = (score: number) => {
    if (score >= 80) return '#00ff00' // Green
    if (score >= 60) return '#ffff00' // Yellow
    if (score >= 40) return '#ff9900' // Orange
    return '#ff0000' // Red
  }

  return (
    <Screen preset="fixed" safeAreaEdges={["top"]}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
        {/* Real-time Score Display - On-Device Feedback (NEW) */}
        {isRecording && onDeviceFeedbackEnabled && onDeviceFeedback && (
          <View style={styles.scoreOverlay}>
            <View style={[styles.scoreContainer, { 
              backgroundColor: getScoreColor(onDeviceScore) + '20',
              borderColor: getScoreColor(onDeviceScore)
            }]}>
              <Text style={[styles.scoreLabel, { color: theme.colors.text }]}>
                Live Score
              </Text>
              <Text style={[styles.scoreValue, { color: getScoreColor(onDeviceScore) }]}>
                {Math.round(onDeviceScore)}%
              </Text>
              <Text style={[styles.scoreRating, { color: theme.colors.textDim }]}>
                {onDeviceFeedback.frameCount} frames • {onDeviceFeedback.avgProcessingTime.toFixed(0)}ms
              </Text>
              <Text style={[styles.scoreRating, { color: theme.colors.textDim, fontSize: 10 }]}>
                Confidence: {(onDeviceFeedback.confidence * 100).toFixed(0)}%
              </Text>
            </View>
          </View>
        )}

        {/* "Great!" Feedback Animation */}
        {showGreatFeedback && (
          <View style={styles.greatFeedbackOverlay}>
            <View style={[styles.greatFeedbackContainer, { backgroundColor: '#00ff00' + 'E6' }]}>
              <MaterialIcons name="emoji-events" size={48} color="#fff" />
              <Text style={styles.greatFeedbackText}>Great!</Text>
            </View>
          </View>
        )}

        {/* Feedback Error Display */}
        {feedbackError && (
          <View style={styles.errorOverlay}>
            <View style={[styles.errorContainer, { backgroundColor: theme.colors.error }]}>
              <MaterialIcons name="error-outline" size={24} color="#fff" />
              <Text style={styles.errorText}>{feedbackError}</Text>
              <TouchableOpacity onPress={() => setFeedbackError('')}>
                <MaterialIcons name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.colors.background, borderBottomColor: theme.colors.border }]}>
          <TouchableOpacity onPress={handleBackPress} style={[styles.backButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]}>
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.palette.neutral100} />
            <Text style={[styles.backButtonText, { color: theme.colors.palette.neutral100 }]}>Back</Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: theme.colors.text }]}>{challengeData.title}</Text>
          
          {/* Recording Timer */}
          {recordingState === RecordingState.RECORDING && (
            <View style={[styles.timerContainer, { backgroundColor: theme.colors.error }]}>
              <MaterialIcons name="fiber-manual-record" size={16} color={theme.colors.palette.neutral100} />
              <Text style={[styles.timerText, { color: theme.colors.palette.neutral100 }]}>
                {formatTime(recordingTime)}
              </Text>
            </View>
          )}
        </View>

        {/* Main Content */}
        <View style={styles.mainContainer}>
          {renderVideoPreview()}
          {renderCountdown()}
        </View>

        {/* Controls - Sticky on mobile */}
        <View style={[styles.controlsWrapper, { backgroundColor: theme.colors.background }]}>
          {renderControls()}
        </View>

        {/* Speed Slider Overlay */}
        {showSpeedSlider && (
          <View style={styles.speedSliderOverlay}>
            <View style={[styles.speedSliderContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
              <View style={styles.speedSliderHeader}>
                <Text style={[styles.speedSliderTitle, { color: theme.colors.text }]}>
                  Playback Speed
                </Text>
                <TouchableOpacity onPress={() => setShowSpeedSlider(false)}>
                  <MaterialIcons name="close" size={24} color={theme.colors.text} />
                </TouchableOpacity>
              </View>
              
              <View style={styles.speedSliderContent}>
                <Text style={[styles.speedSliderLabel, { color: theme.colors.textDim }]}>
                  0.5x
                </Text>
                <Slider
                  style={{ flex: 1, height: 40 }}
                  minimumValue={0.5}
                  maximumValue={2.0}
                  value={playbackRate}
                  onValueChange={handleSpeedSliderChange}
                  minimumTrackTintColor={theme.colors.tint}
                  maximumTrackTintColor={theme.colors.border}
                  thumbTintColor={theme.colors.tint}
                />
                <Text style={[styles.speedSliderLabel, { color: theme.colors.textDim }]}>
                  2.0x
                </Text>
              </View>
              
              <Text style={[styles.speedSliderValue, { color: theme.colors.text }]}>
                {playbackRate.toFixed(2)}x
              </Text>
            </View>
          </View>
        )}

            {/* Results Screen Modal */}
        <ChallengeResultsScreen
          visible={showResults && !!analysisResult}
          analysisResult={analysisResult}
          challengeData={challengeData}
          userVideo={uploadedVideoUrl}
          challengeVideo={challengeData.demoVideoURL}
          onClose={handleCloseResults}
          onShare={handleShareResults}
          onNewChallenge={handleNewChallenge}
        />

        {/* Video Comparison Modal */}
        {showComparisonModal && comparisonData && (
          <View style={styles.modalOverlay}>
            <View style={[styles.comparisonModal, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
              {/* Modal Header */}
              <View style={[styles.modalHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                  Review Your Recording
                </Text>
                <View style={styles.modalHeaderActions}>
                  {/* Layout Toggle Button */}
                  <TouchableOpacity 
                    style={[styles.layoutToggleButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
                    onPress={toggleComparisonLayout}
                  >
                    <MaterialIcons 
                      name={comparisonLayout === 'vertical' ? 'view-agenda' : 'view-column'} 
                      size={20} 
                      color={theme.colors.text} 
                    />
                  </TouchableOpacity>
                  
                  {/* Close Button */}
                  <TouchableOpacity onPress={() => {
                    setShowComparisonModal(false)
                    setIsPlayingComparison(false)
                    setComparisonCurrentTime(0)
                    // Reset practice scoring state
                    setPracticeScoring(false)
                    setPracticeScore(null)
                    setPracticeScoreError(null)
                    setScoringStep('Getting your score with AI...')
                    handleSyncPause()
                    // Cleanup camera and go back
                    cleanupCamera()
                    navigation.goBack()
                  }}>
                    <MaterialIcons name="close" size={24} color={theme.colors.text} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Scrollable Content */}
              <ScrollView style={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
                {/* Video Comparison */}
                <View style={[
                  styles.comparisonContainer, 
                  { 
                    flexDirection: comparisonLayout === 'horizontal' ? 'row' : 'column',
                    gap: comparisonLayout === 'horizontal' ? 16 : 20 
                  }
                ]}>
                {/* Demo Video */}
                <View style={[
                  styles.videoComparisonPanel,
                  comparisonLayout === 'horizontal' && styles.horizontalVideoPanel
                ]}>
                  <Text style={[styles.videoComparisonLabel, { color: theme.colors.text }]}>
                    Challenge Video
                  </Text>
              <Video
                    ref={comparisonDemoVideoRef}
                    source={{ uri: comparisonData.demoVideoUrl }}
                style={comparisonLayout === 'horizontal' ? 
                  {...styles.comparisonVideo, ...styles.horizontalComparisonVideo} : 
                  styles.comparisonVideo
                }
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                    useNativeControls={false}
                    rate={playbackRate}
                    onPlaybackStatusUpdate={(status: any) => {
                      if (status.isLoaded && status.positionMillis) {
                        setComparisonCurrentTime(status.positionMillis / 1000)
                      }
                    }}
              />
            </View>

                {/* Recorded Video */}
                <View style={[
                  styles.videoComparisonPanel,
                  comparisonLayout === 'horizontal' && styles.horizontalVideoPanel
                ]}>
                  <Text style={[styles.videoComparisonLabel, { color: theme.colors.text }]}>
                    Your Recording
                  </Text>
                  {Platform.OS === 'web' ? (
                    <video
                      ref={comparisonRecordedVideoRef}
                      src={comparisonData.recordedVideoUrl}
                      style={{
                        ...styles.comparisonVideo,
                        ...(comparisonLayout === 'horizontal' && styles.horizontalComparisonVideo)
                      }}
                      playsInline
                      onTimeUpdate={(e) => {
                        const currentTime = (e.target as HTMLVideoElement).currentTime
                        setComparisonCurrentTime(currentTime)
                      }}
                    />
                  ) : (
              <Video
                      source={{ uri: comparisonData.recordedVideoUrl }}
                style={comparisonLayout === 'horizontal' ? 
                  {...styles.comparisonVideo, ...styles.horizontalComparisonVideo} : 
                  styles.comparisonVideo
                }
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                      useNativeControls={false}
              />
                  )}
            </View>
          </View>

              {/* Practice Scoring Section */}
              <View style={[styles.scoringSection, { backgroundColor: theme.colors.palette.neutral100, borderTopColor: theme.colors.border }]}>
                {/* Get Score Button */}
                {!practiceScoring && !practiceScore && !practiceScoreError && (
                  <TouchableOpacity 
                    style={[styles.getScoreButton, { backgroundColor: theme.colors.tint }]}
                    onPress={scorePracticeAttempt}
                  >
                    <MaterialIcons name="analytics" size={20} color={theme.colors.palette.neutral100} />
                    <Text style={[styles.getScoreButtonText, { color: theme.colors.palette.neutral100 }]}>
                      Get Practice Score
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Loading State */}
                {practiceScoring && (
                  <View style={styles.scoringLoadingContainer}>
                    <ActivityIndicator size="small" color={theme.colors.tint} />
                    <View style={styles.scoringLoadingTextContainer}>
                      <Text style={[styles.scoringLoadingText, { color: theme.colors.text }]}>
                        {scoringStep}
                      </Text>
                      <Text style={[styles.scoringLoadingSubtext, { color: theme.colors.textDim }]}>
                        This may take a few moments...
                      </Text>
                    </View>
                  </View>
                )}

                {/* Error State */}
                {practiceScoreError && (
                  <View style={styles.scoringErrorContainer}>
                    <MaterialIcons name="error" size={24} color={theme.colors.error} />
                    <Text style={[styles.scoringErrorText, { color: theme.colors.error }]}>
                      {practiceScoreError}
                    </Text>
                    <TouchableOpacity 
                      style={[styles.retryButton, { backgroundColor: theme.colors.tint }]}
                      onPress={scorePracticeAttempt}
                    >
                      <Text style={[styles.retryButtonText, { color: theme.colors.palette.neutral100 }]}>
                        Try Again
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Score Display */}
                {practiceScore && (
                  <View style={styles.scoreDisplayContainer}>
                    {/* Overall Score Card */}
                    <View style={[styles.practiceScoreCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                      <LinearGradient
                        colors={['rgba(244, 63, 94, 0.1)', 'rgba(244, 63, 94, 0.05)', 'transparent']}
                        style={styles.practiceScoreGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                      />
                      <Text style={[styles.practiceScoreTitle, { color: theme.colors.text }]}>
                        Practice Score
                      </Text>
                      <Text style={[styles.practiceScoreValue, { color: theme.colors.tint }]}>
                        {practiceScore.score}/100
                      </Text>
                      <Text style={[styles.practiceScoreRating, { color: theme.colors.textDim }]}>
                        {practiceScore.overall_rating}
                      </Text>
                      <View style={styles.practiceScoreBar}>
                        <View 
                          style={[
                            styles.practiceScoreProgress, 
                            { 
                              backgroundColor: theme.colors.tint,
                              width: `${practiceScore.score}%`
                            }
                          ]} 
                        />
                      </View>
                    </View>

                    {/* Score Breakdown Grid */}
                    <View style={styles.practiceBreakdownSection}>
                      <Text style={[styles.practiceSectionTitle, { color: theme.colors.text }]}>
                        Performance Breakdown
                      </Text>
                      <View style={styles.practiceMetricsGrid}>
                        {practiceScore.breakdown && Object.entries(practiceScore.breakdown).map(([category, score]) => (
                          <View key={category} style={[styles.practiceMetricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                            <Text style={[styles.practiceMetricLabel, { color: theme.colors.textDim }]}>
                              {category.charAt(0).toUpperCase() + category.slice(1)}
                            </Text>
                            <Text style={[styles.practiceMetricValue, { color: theme.colors.text }]}>
                              {score as number}
                            </Text>
                            <View style={styles.practiceMetricBar}>
                              <View 
                                style={[
                                  styles.practiceMetricProgress, 
                                  { 
                                    backgroundColor: theme.colors.tint,
                                    width: `${(score as number)}%`
                                  }
                                ]} 
                              />
                            </View>
                          </View>
                        ))}
                      </View>
                    </View>

                    {/* Feedback Section */}
                    {practiceScore.feedback && (
                      <View style={styles.practiceFeedbackSection}>
                        <Text style={[styles.practiceSectionTitle, { color: theme.colors.text }]}>
                          Performance Feedback
                        </Text>
                        <View style={[styles.practiceFeedbackCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                          <Text style={[styles.practiceFeedbackText, { color: theme.colors.text }]}>
                            {practiceScore.feedback}
                          </Text>
                        </View>
                      </View>
                    )}

                    {/* Improvement Suggestions */}
                    {practiceScore.improvement_suggestions && practiceScore.improvement_suggestions.length > 0 && (
                      <View style={styles.practiceSuggestionsSection}>
                        <Text style={[styles.practiceSectionTitle, { color: theme.colors.text }]}>
                          Improvement Tips
                        </Text>
                        <View style={[styles.practiceSuggestionsCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                          {practiceScore.improvement_suggestions.map((suggestion: string, index: number) => (
                            <View key={index} style={styles.practiceSuggestionItem}>
                              <Icon icon="check" size={16} color={theme.colors.tint} />
                              <Text style={[styles.practiceSuggestionText, { color: theme.colors.text }]}>
                                {suggestion}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {/* Practice Metrics */}
                    {practiceScore.practice_metrics && (
                      <View style={styles.practiceMetricsSection}>
                        <Text style={[styles.practiceSectionTitle, { color: theme.colors.text }]}>
                          Practice Details
                        </Text>
                        <View style={styles.practiceStatsGrid}>
                          <View style={[styles.practiceStatCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                            <Text style={[styles.practiceStatValue, { color: theme.colors.tint }]}>
                              {practiceScore.practice_metrics.video_duration?.toFixed(1) || '0.0'}s
                            </Text>
                            <Text style={[styles.practiceStatLabel, { color: theme.colors.textDim }]}>
                              Duration
                            </Text>
                          </View>
                          <View style={[styles.practiceStatCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                            <Text style={[styles.practiceStatValue, { color: theme.colors.tint }]}>
                              {practiceScore.practice_timestamp ? new Date(practiceScore.practice_timestamp).toLocaleTimeString() : 'Now'}
                            </Text>
                            <Text style={[styles.practiceStatLabel, { color: theme.colors.textDim }]}>
                              Timestamp
                            </Text>
                          </View>
                        </View>
                      </View>
                    )}
                  </View>
                )}
              </View>
              </ScrollView>

              {/* Central Playback Controls */}
              <View style={[styles.centralControls, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.border }]}>
            <TouchableOpacity 
                  style={[styles.syncPlayButton, { backgroundColor: theme.colors.tint }]}
                  onPress={handleSyncToggle}
                >
                  <MaterialIcons 
                    name={isPlayingComparison ? "pause" : "play-arrow"} 
                    size={32} 
                    color={theme.colors.palette.neutral100} 
                  />
                </TouchableOpacity>
                
                <View style={styles.timeDisplay}>
                  <Text style={[styles.timeText, { color: theme.colors.text }]}>
                    {formatTime(Math.floor(comparisonCurrentTime))}
                  </Text>
                </View>

                <Text style={[styles.syncLabel, { color: theme.colors.textDim }]}>
                  Synchronized Playback
                </Text>
              </View>

              {/* Modal Actions */}
              <View style={[styles.modalActions, { flexDirection:'row'  }]}>
            <TouchableOpacity 
                  style={[styles.modalButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
              onPress={handleRetake}
            >
                  <MaterialIcons name="replay" size={20} color={theme.colors.text} />
                  <Text style={[styles.modalButtonText, { color: theme.colors.text }]}>Retake</Text>
            </TouchableOpacity>

            <TouchableOpacity 
                  style={[styles.modalButton, { backgroundColor: theme.colors.success, borderColor: theme.colors.success }]}
              onPress={handleSubmit}
                  disabled={recordingState === RecordingState.SUBMITTING}
                >
                  <MaterialIcons name="check" size={20} color={theme.colors.palette.neutral100} />
                  <Text style={[styles.modalButtonText, { color: theme.colors.palette.neutral100 }]}>
                    {recordingState === RecordingState.SUBMITTING ? 'Submitting...' : 'Submit'}
                  </Text>
            </TouchableOpacity>
              </View>
          </View>
        </View>
      )}

      {/* Animated Loading Screen - Rendered at root level */}
      <AnimatedLoadingScreen
        visible={uploading || analyzing}
        isAnalyzing={analyzing}
        uploadProgress={uploading ? "Uploading your recording..." : undefined}
      />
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
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '600',
  },
  mainContainer: {
    flex: 1,
    position: 'relative',
  },
  desktopVideoContainer: {
    flex: 1,
    flexDirection: 'row',
    padding: 20,
    gap: 20,
  },
  mobileVideoContainer: {
    flex: 1,
    flexDirection: 'column',
    padding: 16,
    gap: 16,
  },
  fullDemoContainer: {
    flex: 1,
    padding: 16,
    position: 'relative',
  },
  fullDemoVideoPanel: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  miniCameraPreview: {
    position: 'absolute',
    top: 32,
    right: 32,
    width: 120,
    height: 80,
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  miniCameraLabel: {
    position: 'absolute',
    top: 4,
    left: 6,
    fontSize: 10,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    zIndex: 11,
  },
  miniVideo: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  videoPanel: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  videoLabel: {
    position: 'absolute',
    top: 12,
    left: 12,
    zIndex: 10,
    fontSize: 16,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  video: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  videoPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 12,
    marginTop: 8,
  },
  cameraError: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cameraErrorText: {
    marginTop: 12,
    textAlign: 'center',
    fontSize: 14,
  },
  cameraLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cameraLoadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  cameraPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cameraPlaceholderText: {
    textAlign: 'center',
    fontSize: 14,
  },
  countdownOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  countdownContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  countdownNumber: {
    fontSize: 48,
    fontWeight: 'bold',
  },
  controlsWrapper: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  controlsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    flexWrap: 'wrap',
  },
  controlButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 6,
    minHeight: 44,
    minWidth: 80,
  },
  controlButtonText: {
    fontWeight: '600',
    fontSize: 14,
  },
  submittingContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submittingText: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
    padding: 0,
  },
  comparisonModal: {
    width: '100%',
    height: '100%',
    maxWidth: '100%',
    maxHeight: '100%',
    borderRadius: 0,
    borderWidth: 0,
    overflow: 'hidden',
  },
  modalScrollContent: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  modalHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  layoutToggleButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  comparisonContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    flex: 1,
  },
  videoComparisonPanel: {
    minHeight: 600,
    flex: 1,
  },
  horizontalVideoPanel: {
    minHeight: 550,
    maxHeight: 550,
    flex: 1,
  },
  videoComparisonLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  comparisonVideo: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: '#000',
    minHeight: 600,
  },
  horizontalComparisonVideo: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: '#000',
    minHeight: 550,
    maxHeight: 550,
    aspectRatio: 9/16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  modalButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 8,
    minHeight: 44,
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  centralControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    gap: 12,
  },
  syncPlayButton: {
    width: 44,
    height: 44,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  timeDisplay: {
    minWidth: 60,
    alignItems: 'center',
  },
  timeText: {
    fontSize: 18,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  syncLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  // Practice scoring styles
  scoringSection: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  getScoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    gap: 8,
  },
  getScoreButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  scoringLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 16,
  },
  scoringLoadingTextContainer: {
    alignItems: 'center',
  },
  scoringLoadingText: {
    fontSize: 16,
    fontWeight: '500',
  },
  scoringLoadingSubtext: {
    fontSize: 12,
    marginTop: 4,
  },
  scoringErrorContainer: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 12,
  },
  scoringErrorText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  scoreDisplayContainer: {
    gap: 24,
  },
  // Practice Score Card
  practiceScoreCard: {
    padding: 28,
    borderRadius: 20,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  practiceScoreGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  practiceScoreTitle: {
    fontSize: 18,
    marginBottom: 8,
    fontWeight: '600',
  },
  practiceScoreValue: {
    fontSize: 48,
    fontWeight: '900',
    marginBottom: 16,
  },
  practiceScoreRating: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  practiceScoreBar: {
    width: '100%',
    height: 12,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 6,
    overflow: 'hidden',
  },
  practiceScoreProgress: {
    height: '100%',
    borderRadius: 6,
  },
  // Practice Breakdown Section
  practiceBreakdownSection: {
    gap: 16,
  },
  practiceSectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 16,
  },
  practiceMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  practiceMetricCard: {
    width: '48%',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  practiceMetricLabel: {
    fontSize: 14,
    marginBottom: 8,
    fontWeight: '600',
  },
  practiceMetricValue: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 8,
  },
  practiceMetricBar: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  practiceMetricProgress: {
    height: '100%',
    borderRadius: 3,
  },
  // Practice Feedback Section
  practiceFeedbackSection: {
    gap: 16,
  },
  practiceFeedbackCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  practiceFeedbackText: {
    fontSize: 16,
    lineHeight: 24,
  },
  // Practice Suggestions Section
  practiceSuggestionsSection: {
    gap: 16,
  },
  practiceSuggestionsCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  practiceSuggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  practiceSuggestionText: {
    fontSize: 16,
    marginLeft: 12,
    flex: 1,
    lineHeight: 22,
  },
  // Practice Metrics Section
  practiceMetricsSection: {
    gap: 16,
  },
  practiceStatsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  practiceStatCard: {
    flex: 1,
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  practiceStatValue: {
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 4,
  },
  practiceStatLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2000,
  },
  loadingContainer: {
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    maxWidth: 300,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  loadingTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  loadingSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  speedSliderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1500,
  },
  speedSliderContainer: {
    width: '90%',
    maxWidth: 400,
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  speedSliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  speedSliderTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  speedSliderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  speedSliderLabel: {
    fontSize: 14,
    fontWeight: '600',
    minWidth: 30,
  },
  speedSliderValue: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  // Real-time scoring styles
  scoreOverlay: {
    position: 'absolute',
    bottom: 120,
    right: 20,
    zIndex: 1000,
  },
  scoreContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    minWidth: 100,
  },
  scoreLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  scoreValue: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  scoreRating: {
    fontSize: 10,
    fontWeight: '600',
  },
  greatFeedbackOverlay: {
    position: 'absolute',
    top: '40%',
    left: 0,
    right: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2000,
    pointerEvents: 'none',
  },
  greatFeedbackContainer: {
    paddingHorizontal: 40,
    paddingVertical: 24,
    borderRadius: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },
  greatFeedbackText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 12,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  // Error overlay styles
  errorOverlay: {
    position: 'absolute',
    top: 80,
    left: 20,
    right: 20,
    zIndex: 2000,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
}) 

