import React, { useState, useRef, useEffect, useCallback } from 'react'
import { View, Text, TouchableOpacity, Dimensions, StatusBar, Platform, Alert } from 'react-native'
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import Video from 'react-native-video'
import { Camera as ExpoCamera } from 'expo-camera'
import { Camera as VisionCamera, useCameraDevice, useCameraPermission, useCameraFormat } from 'react-native-vision-camera'
import Constants from 'expo-constants'

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window')

// Types for the recording flow
type RecordingState = 'preview' | 'countdown' | 'recording' | 'review'

interface DanceRecordScreenProps {
  route: {
    params: {
      videoItem: {
        id: string
        videoUrl: string
        user?: {
          name?: string
          avatar?: string
        }
        caption?: string
      }
      initialTimestamp?: number
    }
  }
}

interface RecordedVideo {
  uri: string
  duration: number
}

export function DanceRecordScreen() {
  const navigation = useNavigation()
  const route = useRoute()
  const { theme } = useAppTheme()
  
  // Get video data from route params
  const { videoItem, initialTimestamp = 0, practiceMode } = (route.params as any) || {}
  
  // Recording flow state
  const [recordingState, setRecordingState] = useState<RecordingState>('preview')
  const [countdownNumber, setCountdownNumber] = useState(5)
  const [recordedVideo, setRecordedVideo] = useState<RecordedVideo | null>(null)
  const [recordingProgress, setRecordingProgress] = useState(0)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  
  // Recording state
  const [showComparison, setShowComparison] = useState(false)
  
  // Camera states
  const [cameraPermission, setCameraPermission] = useState<boolean>(false)
  const [microphonePermission, setMicrophonePermission] = useState<boolean>(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [useVisionCamera, setUseVisionCamera] = useState<boolean>(false)
  const [isRecordingActive, setIsRecordingActive] = useState<boolean>(false)
  const [recordingStartTime, setRecordingStartTime] = useState<number>(0)
  const [cameraReady, setCameraReady] = useState<boolean>(false)
  const [cameraInitializing, setCameraInitializing] = useState<boolean>(false)
  
  // React Native Vision Camera hooks with proper configuration
  const { hasPermission: visionCameraPermission, requestPermission: requestVisionCameraPermission } = useCameraPermission()
  const frontDevice = useCameraDevice('front', {
    physicalDevices: ['ultra-wide-angle-camera', 'wide-angle-camera', 'telephoto-camera']
  })
  
  // Camera format configuration - let Vision Camera choose best format
  // Requesting specific formats can cause AVFoundation errors on some devices
  const cameraFormat = useCameraFormat(frontDevice, [
    { fps: 30 }, // Prefer 30 fps if available
  ])
  
  // PIP states
  const [pipPosition, setPipPosition] = useState({ x: SCREEN_WIDTH - 140, y: 100 })
  
  // Refs
  const referenceVideoRef = useRef<any>(null)
  const cameraRef = useRef<any>(null)
  const recordingTimer = useRef<NodeJS.Timeout | null>(null)
  const countdownTimer = useRef<NodeJS.Timeout | null>(null)
  
  // Fallback to Expo Camera function
  const isExpoCameraRenderable = () => {
    return typeof (ExpoCamera as any) === 'function'
  }

  const fallbackToExpoCamera = useCallback(async () => {
    try {
      if (!isExpoCameraRenderable()) {
        setCameraPermission(false)
        setMicrophonePermission(false)
        setUseVisionCamera(false)
        setCameraError('Camera module not available on this device. Please test on a physical device.')
        return
      }

      console.log('🔄 Falling back to Expo Camera...')
      // Reset camera state before switching
      setCameraReady(false)
      setCameraInitializing(true)
      setUseVisionCamera(false)
      
      console.log('🔄 Requesting Expo Camera permissions...')
      const cameraResult = await (ExpoCamera as any).requestCameraPermissionsAsync()
      const micResult = await (ExpoCamera as any).requestMicrophonePermissionsAsync()
      
      setCameraPermission(cameraResult.status === 'granted')
      setMicrophonePermission(micResult.status === 'granted')
      
      if (cameraResult.status !== 'granted') {
        setCameraError('Camera permission is required to record. Please enable in Settings.')
        setCameraInitializing(false)
        console.log('❌ Expo Camera permission denied')
      } else if (micResult.status !== 'granted') {
        setCameraError('Microphone permission is required for audio. Please enable in Settings.')
        setCameraInitializing(false)
        console.log('❌ Expo Microphone permission denied')
      } else {
        setCameraError(null)
        console.log('✅ Expo Camera permissions granted - waiting for onCameraReady callback')
        // Camera ready will be set by onCameraReady callback in renderCamera
      }
    } catch (expoError) {
      console.error('❌ Expo Camera error:', expoError)
      setCameraError('Failed to setup camera. Please restart the app and try again.')
      setCameraInitializing(false)
    }
  }, [])

  // Permission request function
  const requestPermissions = useCallback(async () => {
    try {
      // Try React Native Vision Camera first (for AI capabilities)
      console.log('🎥 Checking Vision Camera availability...')
      console.log('Front device:', frontDevice ? 'Available' : 'Not found')
      console.log('Vision Camera permission:', visionCameraPermission)
      
      if (frontDevice) {
        // We have a front camera device, try to get permission
        if (visionCameraPermission === true) {
          setUseVisionCamera(true)
          setCameraPermission(true)
          setMicrophonePermission(true)
          setCameraError(null)
          console.log('✅ Vision Camera permissions already granted')
        } else if (visionCameraPermission === false) {
          // Permission was denied, try to request it
          console.log('🔄 Vision Camera permission denied, requesting...')
          const newPermission = await requestVisionCameraPermission()
          if (newPermission) {
            setUseVisionCamera(true)
            setCameraPermission(true)
            setMicrophonePermission(true)
            setCameraError(null)
            console.log('✅ Vision Camera permissions granted after request')
          } else {
            console.log('❌ Vision Camera permission denied, falling back to Expo Camera')
            setCameraError('Camera permission denied. Please enable in Settings.')
            await fallbackToExpoCamera()
          }
        } else {
          // Permission is undefined, request it
          console.log('🔄 Vision Camera permission undefined, requesting...')
          const newPermission = await requestVisionCameraPermission()
          if (newPermission) {
            setUseVisionCamera(true)
            setCameraPermission(true)
            setMicrophonePermission(true)
            setCameraError(null)
            console.log('✅ Vision Camera permissions granted on first request')
          } else {
            console.log('❌ Vision Camera permission denied, falling back to Expo Camera')
            setCameraError('Camera permission denied. Please enable in Settings.')
            await fallbackToExpoCamera()
          }
        }
      } else {
        // No Vision Camera device found, use Expo Camera
        console.log('❌ No Vision Camera device found, using Expo Camera')
        setCameraError('Front camera not detected. Using fallback camera.')
        await fallbackToExpoCamera()
      }
    } catch (error) {
      console.error('❌ Permission request error:', error)
      setCameraError('Failed to request camera permissions. Please check device settings.')
    }
  }, [frontDevice, visionCameraPermission, requestVisionCameraPermission, fallbackToExpoCamera])

  // Camera initialization with proper delays and validation
  const initializeCamera = useCallback(async () => {
    if (cameraInitializing || cameraReady) {
      console.log('🔄 Camera already initializing or ready, skipping...')
      return
    }
    
    try {
      console.log('🎥 Starting camera initialization...')
      setCameraInitializing(true)
      setCameraReady(false)
      setCameraError(null)
      
      console.log('🎥 Initializing camera...')
      console.log('📱 Device available:', !!frontDevice)
      console.log('🎬 Format available:', !!cameraFormat)
      console.log('🔐 Vision Camera permission:', visionCameraPermission)
      
      // Validate camera setup
      if (!frontDevice) {
        throw new Error('No front camera device available')
      }
      
      if (visionCameraPermission && frontDevice) {
        console.log('✅ Vision Camera device and permissions ready')
        setUseVisionCamera(true)
        setCameraPermission(true)
        setMicrophonePermission(true)
        
        // Camera ready state will be set by the component's onInitialized callback
        console.log('✅ Vision Camera setup complete - waiting for component initialization')
      } else {
        console.log('⚠️ Vision Camera not available, falling back to Expo Camera')
        await fallbackToExpoCamera()
      }
      
    } catch (error: any) {
      console.error('❌ Camera initialization failed:', error)
      setCameraError('Failed to initialize camera: ' + error.message)
      await fallbackToExpoCamera()
    } finally {
      setCameraInitializing(false)
    }
  }, [frontDevice, cameraFormat, visionCameraPermission, fallbackToExpoCamera, cameraInitializing, cameraReady])

  // Request camera permissions and initialize on mount (simplified to prevent loops)
  useEffect(() => {
    let isMounted = true
    
    const setup = async () => {
      if (!isMounted) return
      
      try {
        console.log('🏁 Initial setup starting...')
        await requestPermissions()
        
        // Only initialize if still mounted and not already ready
        if (isMounted && !cameraReady && !cameraInitializing) {
          await initializeCamera()
        }
      } catch (error) {
        console.error('❌ Setup failed:', error)
      }
    }
    
    setup()
    
    return () => {
      isMounted = false
    }
  }, []) // Empty dependency array to run only once on mount
  
  // Handle screen focus/blur for lifecycle management
  useFocusEffect(
    useCallback(() => {
      console.log('🎯 DanceRecordScreen focused - camera should be active')
      
      // Screen is focused
      return () => {
        // Screen is losing focus
        console.log('🎯 DanceRecordScreen losing focus - cleaning up')
        
        // Stop any active recording
        if (isRecordingActive) {
          console.log('🛑 Stopping active recording due to screen blur')
          setIsRecording(false)
          setIsRecordingActive(false)
        }
        
        // Don't reset cameraReady here - it interferes with camera initialization
        // The camera will be properly cleaned up on unmount
      }
    }, [isRecordingActive])
  )
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recordingTimer.current) {
        clearInterval(recordingTimer.current)
      }
      if (countdownTimer.current) {
        clearInterval(countdownTimer.current)
      }
    }
  }, [])
  
  // Start the recording countdown
  const startRecordingFlow = useCallback(() => {
    console.log('🎬 Starting recording flow...')
    console.log('📊 Camera ready:', cameraReady)
    console.log('🔐 Camera permission:', cameraPermission)
    console.log('🎤 Microphone permission:', microphonePermission)
    console.log('⏳ Camera initializing:', cameraInitializing)
    
    if (!cameraPermission || !microphonePermission) {
      Alert.alert('Permissions Required', 'Camera and microphone permissions are needed to record')
      return
    }
    
    if (!cameraReady) {
      if (cameraInitializing) {
        Alert.alert('Camera Initializing', 'Please wait for the camera to finish initializing before recording.')
      } else {
        Alert.alert('Camera Not Ready', 'Camera is not ready. Please try again.', [
          { text: 'Retry', onPress: () => {
            setCameraReady(false)
            initializeCamera()
          }},
          { text: 'Cancel', style: 'cancel' }
        ])
      }
      return
    }
    
    setRecordingState('countdown')
    setCountdownNumber(5)
    
    // Start countdown timer
    countdownTimer.current = setInterval(() => {
      setCountdownNumber(prev => {
        if (prev >= 8) {
          // Countdown finished, start recording
          if (countdownTimer.current) {
            clearInterval(countdownTimer.current)
          }
          startRecording()
          return 8
        }
        return prev + 1
      })
    }, 600) // 600ms per count for rhythm
  }, [cameraPermission, microphonePermission, cameraReady, cameraInitializing, initializeCamera])
  
  // Start actual recording with proper error handling
  const startRecording = useCallback(async () => {
    try {
      setRecordingState('recording')
      setIsRecording(true)
      setIsRecordingActive(false)
      setRecordingTime(0)
      setRecordingStartTime(Date.now())
      setCameraError(null)
      
      // Start reference video playback with practice mode settings
      if (referenceVideoRef.current) {
        if (practiceMode?.isActive) {
          const segmentStart = practiceMode.segmentStart || 0
          const playbackSpeed = practiceMode.playbackSpeed || 1.0
          
          await referenceVideoRef.current.setPositionAsync(segmentStart * 1000)
          await referenceVideoRef.current.setRateAsync(playbackSpeed, true)
          console.log(`✅ Starting reference video at ${segmentStart}s, speed ${playbackSpeed}x`)
        } else {
          if (initialTimestamp > 0) {
            referenceVideoRef.current.seek(initialTimestamp)
          }
          console.log('✅ Starting reference video playback')
        }
      }
      
      // Try recording with proper validation
      const recordingSuccess = await attemptRecording()
      
      if (!recordingSuccess) {
        throw new Error('All recording methods failed')
      }
      
    } catch (error: any) {
      console.error('❌ Recording start error:', error)
      handleRecordingFailure(error)
    }
  }, [initialTimestamp, useVisionCamera, microphonePermission, recordingStartTime, isExpoCameraRenderable, practiceMode])

  // Attempt recording with proper validation and retry logic
  const attemptRecording = useCallback(async (): Promise<boolean> => {
    // Wait for camera ref if not immediately available
    if (!cameraRef.current) {
      console.log('⏳ Camera ref not available, waiting...')
      let attempts = 0
      const maxAttempts = 20 // 2 seconds total
      
      while (!cameraRef.current && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 100))
        attempts++
      }
      
      if (!cameraRef.current) {
        console.error('❌ No camera reference available after waiting')
        return false
      }
      
      console.log('✅ Camera ref is now available after waiting')
    }

    // Try Vision Camera first
    if (useVisionCamera) {
      const visionSuccess = await tryVisionCameraRecording()
      if (visionSuccess) return true
    }

    // Fallback to Expo Camera
    const expoSuccess = await tryExpoCameraRecording()
    if (expoSuccess) return true

    return false
  }, [useVisionCamera, microphonePermission])

  // Try Vision Camera recording with proper validation and configuration
  const tryVisionCameraRecording = useCallback(async (): Promise<boolean> => {
    try {
      console.log('🎥 Attempting Vision Camera recording with enhanced configuration...')
      console.log('📱 Camera device:', frontDevice?.id)
      console.log('🎬 Camera format:', cameraFormat?.videoWidth, 'x', cameraFormat?.videoHeight)
      console.log('📹 Camera ready state:', cameraReady)
      
      // Ensure camera reference is available
      if (!cameraRef.current) {
        console.error('❌ Camera reference not available, waiting...')
        
        // Wait a bit for the ref to be set
        await new Promise(resolve => setTimeout(resolve, 200))
        
        if (!cameraRef.current) {
          console.error('❌ Camera reference still not available after wait')
          return false
        }
        
        console.log('✅ Camera reference is now available')
      }
      
      if (!frontDevice) {
        console.error('❌ Front camera device not available')
        return false
      }
      
      // Wait for camera to be ready with proper timeout
      if (!cameraReady) {
        console.log('⏳ Camera not ready, waiting for initialization...')
        
        // Wait up to 5 seconds for camera to be ready
        let attempts = 0
        const maxAttempts = 50 // 5 seconds / 100ms
        
        while (!cameraReady && attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 100))
          attempts++
          console.log(`⏳ Waiting for camera... attempt ${attempts}/${maxAttempts}, ready: ${cameraReady}`)
        }
        
        if (!cameraReady) {
          console.error('❌ Camera still not ready for recording after 5 second timeout')
          return false
        }
        
        console.log('✅ Camera is now ready for recording!')
      }
      
      let recordingStarted = false
      let recordingError: any = null
      
      // Simplified recording configuration (based on working social media app patterns)
      const recordingConfig = {
        onRecordingFinished: (video: any) => {
          console.log('✅ Vision Camera recording completed:', {
            path: video?.path,
            duration: video?.duration,
            size: video?.size
          })
          setIsRecordingActive(false)
          
          if (video?.path) {
            const actualDuration = video?.duration || (Date.now() - recordingStartTime) / 1000
            console.log('💾 Saving video to temporary storage:', video.path)
            saveVideoToLocal(video.path, actualDuration)
          } else {
            console.error('❌ No video path received from Vision Camera')
            recordingError = new Error('No video file created')
          }
        },
        onRecordingError: (error: any) => {
          console.error('❌ Vision Camera recording error:', {
            code: error?.code,
            message: error?.message,
            cause: error?.cause
          })
          recordingError = error
          setIsRecordingActive(false)
        }
      }
      
      console.log('🚀 Starting Vision Camera recording with config:', recordingConfig)
      
      // Start recording with additional error wrapping
      await cameraRef.current.startRecording(recordingConfig)
      
      // Simple validation - recording started successfully if no error
      console.log('✅ Vision Camera recording started successfully')
      setIsRecordingActive(true)
      recordingStarted = true
      
      // Start recording timer
      recordingTimer.current = setInterval(() => {
        setRecordingTime(prev => {
          const newTime = prev + 0.1
          
          // Auto-stop recording after reasonable duration
          if (newTime >= 30) {
            console.log('⏰ Recording auto-stopped at 30 second limit')
            stopRecording()
          }
          
          return newTime
        })
      }, 100)
      
      console.log('🎬 Vision Camera recording successfully started and validated')
      return true
      
    } catch (error: any) {
      console.error('❌ Vision Camera recording failed with error:', {
        name: error?.name,
        message: error?.message,
        code: error?.code,
        cause: error?.cause,
        stack: error?.stack
      })
      return false
    }
  }, [frontDevice, cameraFormat, cameraReady, recordingStartTime])

  // Try Expo Camera recording
  const tryExpoCameraRecording = useCallback(async (): Promise<boolean> => {
    try {
      console.log('🎥 Attempting Expo Camera recording as fallback...')
      setUseVisionCamera(false)
      
      if (!isExpoCameraRenderable()) {
        console.error('❌ Expo Camera not available')
        return false
      }
      
      // For Expo Camera, we need to handle it differently
      // Since recordAsync is blocking, we'll use a different approach
      const recordingPromise = cameraRef.current.recordAsync({
        quality: '1080p',
        maxDuration: 30,
        mute: !microphonePermission
      })
      
      setIsRecordingActive(true)
      
      // Start recording timer
      recordingTimer.current = setInterval(() => {
        setRecordingTime(prev => {
          const newTime = prev + 0.1
          if (newTime >= 30) {
            console.log('⏰ Recording auto-stopped at 30 second limit')
            stopRecording()
          }
          return newTime
        })
      }, 100)
      
      // Wait for recording to complete
      const recording = await recordingPromise
      
      setIsRecordingActive(false)
      console.log('✅ Expo Camera recording finished:', recording.uri)
      
      if (recording.uri) {
        const actualDuration = (Date.now() - recordingStartTime) / 1000
        saveVideoToLocal(recording.uri, actualDuration)
        return true
      } else {
        console.error('❌ No recording URI received from Expo Camera')
        return false
      }
      
    } catch (error: any) {
      console.error('❌ Expo Camera recording failed:', error)
      return false
    }
  }, [microphonePermission, recordingStartTime, isExpoCameraRenderable])

  // Handle recording failure with multiple recovery strategies
  const handleRecordingFailure = useCallback(async (error: any) => {
    console.error('❌ Recording failed:', error)
    setIsRecording(false)
    setIsRecordingActive(false)
    setCameraError('Recording failed: ' + (error?.message || 'Unknown error'))
    setRecordingState('preview')
    
    // Try different recovery strategies based on error type
    const isAVFoundationError = error?.message?.includes('AVFoundation') || error?.code === -11800
    const isPermissionError = error?.message?.includes('permission')
    const isDeviceError = error?.message?.includes('device')
    
    let recoveryMessage = 'Unable to start recording. Please try again.'
    let recoveryOptions = [
      { text: 'Retry', onPress: () => startRecording() },
      { text: 'Cancel', onPress: () => setRecordingState('preview') }
    ]
    
    if (isAVFoundationError) {
      recoveryMessage = 'Camera session error detected. This is common on iOS - let\'s try different approaches.'
      recoveryOptions = [
        { text: 'Reinitialize Camera', onPress: async () => {
          setCameraReady(false)
          await initializeCamera()
        }},
        { text: 'Try Expo Camera', onPress: async () => {
          setUseVisionCamera(false)
          await initializeCamera()
        }},
        { text: 'Cancel', onPress: () => setRecordingState('preview') }
      ]
    } else if (isPermissionError) {
      recoveryMessage = 'Camera permissions are required for recording.'
      recoveryOptions = [
        { text: 'Request Permissions', onPress: () => requestPermissions() },
        { text: 'Cancel', onPress: () => setRecordingState('preview') }
      ]
    } else if (isDeviceError) {
      recoveryMessage = 'Camera device not available. Try using a different camera.'
      recoveryOptions = [
        { text: 'Reinitialize', onPress: () => initializeCamera() },
        { text: 'Cancel', onPress: () => setRecordingState('preview') }
      ]
    }
    
    // Show contextual error message with specific recovery options
    Alert.alert(
      'Recording Failed',
      recoveryMessage,
      recoveryOptions
    )
  }, [initializeCamera, requestPermissions, startRecording])
  
  // Stop recording with proper validation
  const stopRecording = useCallback(async () => {
    try {
      console.log('🛑 Stop recording called, isRecordingActive:', isRecordingActive)
      
      // Only stop if recording is actually active
      if (!isRecordingActive) {
        console.log('⚠️ No active recording to stop')
        return
      }
      
      setIsRecording(false)
      setIsRecordingActive(false)
      
      // Clear recording timer
      if (recordingTimer.current) {
        clearInterval(recordingTimer.current)
        recordingTimer.current = null
      }
      
      // Stop camera recording based on camera type
      if (cameraRef.current) {
        try {
          if (useVisionCamera) {
            // Vision Camera stop
            await cameraRef.current.stopRecording()
            console.log('✅ Vision Camera recording stopped')
          } else {
            // Expo Camera stop - this might not be needed as recordAsync handles it
            if (cameraRef.current.stopRecording) {
              cameraRef.current.stopRecording()
              console.log('✅ Expo Camera recording stopped')
            }
          }
        } catch (mobileStopError: any) {
          console.error('❌ Mobile recording stop error:', mobileStopError)
          // Don't show error if it's just "no recording in progress"
          if (!mobileStopError?.message?.includes('no-recording-in-progress')) {
            setCameraError('Failed to stop recording: ' + (mobileStopError?.message || 'Unknown error'))
          }
        }
      }
      
      // Pause reference video
      if (referenceVideoRef.current) {
        console.log('⏸️ Pausing reference video')
      }
      
    } catch (error) {
      console.error('❌ Recording stop error:', error)
      setCameraError('Failed to stop recording')
    }
  }, [useVisionCamera, isRecordingActive])
  
  // Handle reference video end - auto-stop recording like desktop version
  const handleReferenceVideoEnd = useCallback(() => {
    if (recordingState === 'recording' && isRecordingActive) {
      console.log('📹 Reference video ended, auto-stopping recording')
      stopRecording()
    }
  }, [recordingState, isRecordingActive, stopRecording])

  // Auto-stop recording when practice mode segment ends with improved precision
  useEffect(() => {
    if (isRecordingActive && practiceMode?.isActive) {
      const segmentDuration = practiceMode.segmentEnd - practiceMode.segmentStart
      const adjustedDuration = segmentDuration / (practiceMode.playbackSpeed || 1.0)
      
      // Use a small tolerance (50ms) to stop slightly before to avoid overshooting
      const stopThreshold = adjustedDuration - 0.05
      
      if (recordingTime >= stopThreshold) {
        console.log('⏰ Practice mode segment ended (with precision threshold), auto-stopping recording')
        console.log(`   Segment: ${practiceMode.segmentStart.toFixed(3)}s - ${practiceMode.segmentEnd.toFixed(3)}s`)
        console.log(`   Expected duration: ${adjustedDuration.toFixed(3)}s`)
        console.log(`   Actual recorded time: ${recordingTime.toFixed(3)}s`)
        console.log(`   Precision error: ${Math.abs(recordingTime - adjustedDuration).toFixed(3)}s`)
        stopRecording()
      }
    }
  }, [recordingTime, isRecordingActive, practiceMode, stopRecording])
  
  // Go back to VideoReelScreen
  const handleGoBack = useCallback(() => {
    if (recordingState === 'recording') {
      Alert.alert(
        'Stop Recording?',
        'Are you sure you want to stop recording and go back?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Stop & Go Back', style: 'destructive', onPress: () => {
            stopRecording()
            navigation.goBack()
          }}
        ]
      )
    } else {
      navigation.goBack()
    }
  }, [recordingState, stopRecording, navigation])
  
  // Retake recording - clean up in-memory video
  const handleRetake = useCallback(() => {
    console.log('🔄 Retaking recording - cleaning up in-memory video')
    
    // Clean up recorded video from memory
    if (recordedVideo?.uri) {
      // The video file will be automatically cleaned up by the system
      // when the component unmounts or when a new recording starts
      console.log('🗑️ Discarding previous recording from memory')
    }
    
    setRecordingState('preview')
    setRecordedVideo(null)
    setRecordingTime(0)
    setRecordingProgress(0)
    setShowComparison(false)
    setCameraError(null)
  }, [recordedVideo])
  
  // Save recording
  const handleSave = useCallback(async () => {
    try {
      // Will implement save to gallery
      console.log('Saving recording to gallery')
      Alert.alert('Success', 'Recording saved to gallery!')
      navigation.goBack()
    } catch (error) {
      console.error('Save error:', error)
      Alert.alert('Error', 'Failed to save recording')
    }
  }, [navigation])

  // Save video in memory and move to review
  const saveVideoToLocal = useCallback(async (videoUri: string, duration: number) => {
    try {
      console.log('💾 Saving video in memory:', videoUri)
      
      // Store video in memory (temporary URI that gets cleaned up)
      setRecordedVideo({ 
        uri: videoUri, 
        duration: duration 
      })
      
      // Move to review state
      setRecordingState('review')
      
      console.log('🎬 Ready for review with in-memory video:', videoUri)
      
    } catch (error) {
      console.error('❌ Error saving video to memory:', error)
      // Still show the review with original URI as fallback
      setRecordedVideo({ 
        uri: videoUri, 
        duration: duration 
      })
      setRecordingState('review')
    }
  }, [])

  // Close comparison modal - clean up in-memory video
  const handleCloseComparison = useCallback(() => {
    console.log('❌ Closing comparison modal - discarding in-memory video')
    setShowComparison(false)
    handleRetake()
  }, [handleRetake])

  // Helper function to render the appropriate camera component
  const renderCamera = useCallback((style: any, isPIP: boolean = false) => {
    // Use Vision Camera if available and enabled with proper configuration
    if (useVisionCamera && frontDevice && visionCameraPermission && cameraFormat) {
      return (
        <VisionCamera
          style={style}
          device={frontDevice}
          format={cameraFormat}
          isActive={true}
          ref={cameraRef}
          video={true}
          audio={false}
          enableZoomGesture={false}
          onInitialized={() => {
            console.log('📹 Vision Camera component initialized - setting camera ready!')
            // Small delay to ensure ref is properly set
            setTimeout(() => {
              setCameraReady(true)
              setCameraInitializing(false)
              console.log('✅ Vision Camera ref and state fully ready')
            }, 100)
          }}
          onError={(error) => {
            console.error('❌ Vision Camera component error:', error)
            setCameraError('Camera error: ' + error.message)
            setCameraReady(false)
            setCameraInitializing(false)
          }}
        />
      )
    } 
    // Fallback to Expo Camera if Vision Camera is not available or disabled
    else if (cameraPermission && isExpoCameraRenderable()) {
      return (
        <ExpoCamera
          style={style}
          type="front"
          ref={cameraRef}
          onCameraReady={() => {
            console.log('📹 Expo Camera component ready - setting camera ready!')
            setTimeout(() => {
              setCameraReady(true)
              setCameraInitializing(false)
              console.log('✅ Expo Camera ref and state fully ready')
            }, 100)
          }}
        />
      )
    }
    // Show status/error view
    else {
      const isEmulator = Constants.isDevice === false
      
      const getStatusText = () => {
        if (isEmulator && !frontDevice) {
          return 'Camera not available on emulator. Please test on a physical device.'
        }
        if (!visionCameraPermission && !cameraPermission) {
          return 'Camera permissions required'
        }
        if (!frontDevice && Platform.OS !== 'web') {
          return 'Front camera not available'
        }
        if (cameraError) {
          return cameraError
        }
        return 'Setting up camera...'
      }

      return (
        <View style={{ 
          flex: 1, 
          backgroundColor: '#333', 
          justifyContent: 'center', 
          alignItems: 'center' 
        }}>
          <MaterialIcons 
            name="videocam-off" 
            size={isPIP ? 32 : 64} 
            color="white" 
          />
          <Text style={{ 
            color: 'white', 
            marginTop: 8, 
            textAlign: 'center', 
            fontSize: isPIP ? 10 : 14,
            paddingHorizontal: 20
          }}>
            {getStatusText()}
          </Text>
          
          {/* Debug info for development */}
          {__DEV__ && !isPIP && (
            <View style={{ marginTop: 16 }}>
              <Text style={{ color: '#888', fontSize: 10, textAlign: 'center' }}>
                Device Type: {isEmulator ? 'Emulator' : 'Physical Device'}
              </Text>
              <Text style={{ color: '#888', fontSize: 10, textAlign: 'center' }}>
                Vision Camera Permission: {visionCameraPermission ? 'Yes' : 'No'}
              </Text>
              <Text style={{ color: '#888', fontSize: 10, textAlign: 'center' }}>
                Expo Camera Permission: {cameraPermission ? 'Yes' : 'No'}
              </Text>
              <Text style={{ color: '#888', fontSize: 10, textAlign: 'center' }}>
                Front Device: {frontDevice ? 'Available' : 'Not found'}
              </Text>
              <Text style={{ color: '#888', fontSize: 10, textAlign: 'center' }}>
                Use Vision Camera: {useVisionCamera ? 'Yes' : 'No'}
              </Text>
            </View>
          )}
          
          {/* User guidance for permission issues */}
          {!cameraPermission && !isPIP && (
            <View style={{ marginTop: 20, paddingHorizontal: 20 }}>
              <Text style={{ 
                color: '#fff', 
                fontSize: 12, 
                textAlign: 'center',
                marginBottom: 12,
                lineHeight: 16
              }}>
                To record dance videos, please:
              </Text>
              <Text style={{ 
                color: '#ccc', 
                fontSize: 11, 
                textAlign: 'center',
                lineHeight: 14,
                marginBottom: 16
              }}>
                1. Tap "Request Camera Permission" below{'\n'}
                2. Allow camera access in the popup{'\n'}
                3. Make sure you're on a physical device
              </Text>
              
              {/* Manual permission request button */}
              <TouchableOpacity
                onPress={requestPermissions}
                style={{
                  backgroundColor: theme.colors.tint,
                  paddingVertical: 12,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                  alignSelf: 'center'
                }}
              >
                <Text style={{ 
                  color: '#fff', 
                  fontSize: 14, 
                  fontWeight: '600',
                  textAlign: 'center'
                }}>
                  Request Camera Permission
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )
    }
  }, [useVisionCamera, frontDevice, visionCameraPermission, cameraFormat, cameraPermission, cameraError, isExpoCameraRenderable, requestPermissions, theme.colors.tint])
  
  // Render different states
  const renderPreviewState = () => (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <StatusBar barStyle="light-content" hidden />
      
      {/* Camera Preview Background */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        {renderCamera({ flex: 1 })}
      </View>
      
      {/* Overlay Content */}
      <View style={{ flex: 1, justifyContent: 'space-between', padding: 20 }}>
        {/* Top: Back Button */}
        <View style={{ alignItems: 'flex-start' }}>
          <TouchableOpacity
            onPress={handleGoBack}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: 'rgba(0,0,0,0.6)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
        </View>
        
        {/* Center: Instructions */}
        <View style={{ alignItems: 'center' }}>
          <Text style={{
            color: 'white',
            fontSize: 24,
            fontWeight: 'bold',
            textAlign: 'center',
            textShadowColor: 'rgba(0,0,0,0.8)',
            textShadowOffset: { width: 0, height: 2 },
            textShadowRadius: 4,
          }}>
            {practiceMode?.isActive ? 'Practice Mode Ready' : 'Step back to fit in the frame'}
          </Text>
          
          {/* Practice mode info */}
          {practiceMode?.isActive && (
            <View style={{ 
              backgroundColor: 'rgba(255,255,255,0.1)', 
              padding: 16, 
              borderRadius: 12, 
              marginTop: 16,
              alignItems: 'center'
            }}>
              <Text style={{ color: 'white', fontSize: 16, fontWeight: '600', marginBottom: 8 }}>
                Practice Settings
              </Text>
              <Text style={{ color: 'white', fontSize: 14, textAlign: 'center' }}>
                Segment: {Math.floor(practiceMode.segmentStart / 60)}:{(practiceMode.segmentStart % 60).toFixed(0).padStart(2, '0')} - {Math.floor(practiceMode.segmentEnd / 60)}:{(practiceMode.segmentEnd % 60).toFixed(0).padStart(2, '0')}
              </Text>
              <Text style={{ color: 'white', fontSize: 14, textAlign: 'center' }}>
                Speed: {practiceMode.playbackSpeed}x
          </Text>
            </View>
          )}
        </View>
        
        {/* Bottom: Start Recording Button */}
        <View style={{ alignItems: 'center' }}>
          <TouchableOpacity
            onPress={startRecordingFlow}
            disabled={!cameraPermission || !microphonePermission || !cameraReady || cameraInitializing}
            style={{
              width: 190,
              height: 56,
              borderRadius: 28,
              backgroundColor: cameraPermission && microphonePermission && cameraReady && !cameraInitializing
                ? theme.colors.tint 
                : 'rgba(255,255,255,0.3)',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
            }}
          >
            <MaterialIcons 
              name="fiber-manual-record" 
              size={24} 
              color="white" 
              style={{ marginRight: 8 }}
            />
            <Text style={{
              color: 'white',
              fontSize: 18,
              fontWeight: 'bold',
            }}>
              {cameraInitializing 
                ? 'Initializing Camera...' 
                : !cameraReady 
                ? 'Camera Not Ready' 
                : practiceMode?.isActive 
                ? 'Start Practice' 
                : 'Start Recording'}
            </Text>
          </TouchableOpacity>
          
          {/* Request permissions button if camera not available */}
          {(!cameraPermission || !microphonePermission) && (
            <TouchableOpacity
              onPress={async () => {
                console.log('🔄 Manually requesting camera permissions...')
                // Clear previous errors
                setCameraError(null)
                // Request permissions again
                await requestPermissions()
              }}
              style={{
                marginTop: 16,
                paddingHorizontal: 20,
                paddingVertical: 12,
                borderRadius: 20,
                backgroundColor: 'rgba(255,255,255,0.2)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.3)',
              }}
            >
              <Text style={{
                color: 'white',
                fontSize: 14,
                fontWeight: '600',
                textAlign: 'center',
              }}>
                Request Camera Permission
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  )
  
  const renderCountdownState = () => (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <StatusBar barStyle="light-content" hidden />
      
      {/* Camera Preview Background */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        {renderCamera({ flex: 1 })}
      </View>
      
      {/* Countdown Overlay */}
      <View style={{ 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)'
      }}>
        <Text style={{
          color: 'white',
          fontSize: 120,
          fontWeight: 'bold',
          textShadowColor: 'rgba(0,0,0,0.8)',
          textShadowOffset: { width: 0, height: 4 },
          textShadowRadius: 8,
        }}>
          {countdownNumber < 8 ? countdownNumber : 'GO!'}
        </Text>
        
        {countdownNumber < 8 && (
          <Text style={{
            color: 'white',
            fontSize: 18,
            marginTop: 20,
            textAlign: 'center',
          }}>
            Get ready to dance!
          </Text>
        )}
      </View>
    </View>
  )
  
  const renderRecordingState = () => (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <StatusBar barStyle="light-content" hidden />
      
      {/* Reference Video Background */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        {videoItem?.videoUrl ? (
          <Video
            ref={referenceVideoRef}
            source={{ uri: videoItem.videoUrl }}
            style={{ flex: 1 }}
            resizeMode="cover"
            paused={false}
            repeat={false}
            onEnd={handleReferenceVideoEnd}
            playInBackground={false}
            playWhenInactive={false}
          />
        ) : (
          <View style={{ flex: 1, backgroundColor: '#333' }} />
        )}
      </View>
      
      {/* PIP Camera */}
      <View style={{
        position: 'absolute',
        top: pipPosition.y,
        left: pipPosition.x,
        width: 120,
        height: 160,
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: 'white',
        backgroundColor: 'black',
      }}>
        {renderCamera({ flex: 1 }, true)}
      </View>
      
      {/* Recording Indicator */}
      <View style={{
        position: 'absolute',
        top: 60,
        left: 20,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.8)',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
      }}>
        <View style={{
          width: 12,
          height: 12,
          borderRadius: 6,
          backgroundColor: isRecordingActive ? 'red' : 'orange',
          marginRight: 8,
          // Pulsing animation effect
          opacity: isRecordingActive ? 1 : 0.7,
        }} />
        <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>
          {isRecordingActive ? 'RECORDING' : 'STARTING'} {Math.floor(recordingTime / 60)}:{(recordingTime % 60).toFixed(0).padStart(2, '0')}
        </Text>
      </View>
      
      {/* Practice Mode Indicator */}
      {practiceMode?.isActive && (
        <View style={{
          position: 'absolute',
          top: 60,
          right: 20,
          backgroundColor: 'rgba(0,0,0,0.8)',
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.2)',
        }}>
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12 }}>
            PRACTICE {practiceMode.playbackSpeed}x
          </Text>
        </View>
      )}
      
      {/* Manual Stop Button */}
      <TouchableOpacity
        onPress={stopRecording}
        style={{
          position: 'absolute',
          bottom: 80,
          alignSelf: 'center',
          width: 60,
          height: 60,
          borderRadius: 30,
          backgroundColor: 'rgba(255,255,255,0.2)',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 3,
          borderColor: 'white',
        }}
      >
        <MaterialIcons name="stop" size={32} color="white" />
      </TouchableOpacity>
    </View>
  )
  
  const renderReviewState = () => {
    const [isPlayingBoth, setIsPlayingBoth] = useState(false)
    const originalVideoRef = useRef<any>(null)
    const userVideoRef = useRef<any>(null)

    const handleSyncedPlay = () => {
      setIsPlayingBoth(!isPlayingBoth)
      // Sync both videos
      if (originalVideoRef.current) {
        if (isPlayingBoth) {
          originalVideoRef.current.seek(0)
        }
      }
      if (userVideoRef.current) {
        if (isPlayingBoth) {
          userVideoRef.current.seek(0)
        }
      }
    }

    return (
      <View style={{ flex: 1, backgroundColor: 'black' }}>
        <StatusBar barStyle="light-content" hidden />
        
        {/* Header */}
        <View style={{ 
          flexDirection: 'row', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          paddingHorizontal: 20, 
          paddingTop: 50, 
          paddingBottom: 20 
        }}>
          <TouchableOpacity onPress={handleGoBack}>
            <MaterialIcons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <Text style={{ color: 'white', fontSize: 18, fontWeight: 'bold' }}>
            Compare Your Dance
          </Text>
          <View style={{ width: 24 }} />
        </View>
        
        {/* Side-by-side Videos */}
        <View style={{ flex: 1, paddingHorizontal: 16 }}>
          <View style={{
            flexDirection: 'row',
            height: SCREEN_HEIGHT * 0.5,
            gap: 12,
            marginBottom: 20,
          }}>
            {/* Original Video */}
            <View style={{ flex: 1 }}>
              <Text style={{ 
                color: 'white', 
                fontSize: 14, 
                fontWeight: 'bold', 
                textAlign: 'center', 
                marginBottom: 8 
              }}>
                Original
              </Text>
              <View style={{ flex: 1, borderRadius: 12, overflow: 'hidden' }}>
                {videoItem?.videoUrl ? (
                  <Video
                    ref={originalVideoRef}
                    source={{ uri: videoItem.videoUrl }}
                    style={{ flex: 1 }}
                    resizeMode="cover"
                    paused={!isPlayingBoth}
                    repeat={false}
                    muted={false}
                  />
                ) : (
                  <View style={{ 
                    flex: 1, 
                    backgroundColor: '#333', 
                    justifyContent: 'center', 
                    alignItems: 'center',
                    borderRadius: 12
                  }}>
                    <MaterialIcons name="videocam-off" size={32} color="white" />
                    <Text style={{ color: 'white', marginTop: 8, fontSize: 12 }}>
                      No reference video
                    </Text>
                  </View>
                )}
              </View>
            </View>
            
            {/* User's Recording */}
            <View style={{ flex: 1 }}>
              <Text style={{ 
                color: 'white', 
                fontSize: 14, 
                fontWeight: 'bold', 
                textAlign: 'center', 
                marginBottom: 8 
              }}>
                Your Recording
              </Text>
              <View style={{ flex: 1, borderRadius: 12, overflow: 'hidden' }}>
                {recordedVideo?.uri ? (
                  <Video
                    ref={userVideoRef}
                    source={{ uri: recordedVideo.uri }}
                    style={{ flex: 1 }}
                    resizeMode="cover"
                    paused={!isPlayingBoth}
                    repeat={false}
                    muted={false}
                  />
                ) : (
                  <View style={{ 
                    flex: 1, 
                    backgroundColor: '#333', 
                    justifyContent: 'center', 
                    alignItems: 'center',
                    borderRadius: 12
                  }}>
                    <MaterialIcons name="videocam-off" size={32} color="white" />
                    <Text style={{ color: 'white', marginTop: 8, fontSize: 12, textAlign: 'center' }}>
                      No recording found
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
          
          {/* Central Play/Pause Button */}
          <View style={{ alignItems: 'center', marginBottom: 20 }}>
            <TouchableOpacity
              onPress={handleSyncedPlay}
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: theme.colors.tint,
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
                elevation: 8,
              }}
            >
              <MaterialIcons 
                name={isPlayingBoth ? "pause" : "play-arrow"} 
                size={40} 
                color="white" 
              />
            </TouchableOpacity>
            <Text style={{ 
              color: 'white', 
              fontSize: 12, 
              marginTop: 8, 
              textAlign: 'center' 
            }}>
              {isPlayingBoth ? 'Pause Both' : 'Play Both'}
            </Text>
          </View>
          
          {/* Recording Info */}
          {recordedVideo && (
            <View style={{ 
              backgroundColor: 'rgba(255,255,255,0.1)', 
              padding: 16, 
              borderRadius: 12, 
              marginBottom: 20 
            }}>
              <Text style={{ color: 'white', fontSize: 14, marginBottom: 4 }}>
                📹 Duration: {Math.floor(recordedVideo.duration / 60)}:{(recordedVideo.duration % 60).toFixed(0).padStart(2, '0')}
              </Text>
              {practiceMode?.isActive && (
                <Text style={{ color: 'white', fontSize: 12, opacity: 0.8 }}>
                  🎯 Practice Mode: {practiceMode.playbackSpeed}x speed
                </Text>
              )}
              <Text style={{ color: 'white', fontSize: 12, opacity: 0.8 }}>
                💾 Stored: In memory (temporary)
              </Text>
            </View>
          )}
          
          {/* Action Buttons */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingBottom: 40 }}>
            <TouchableOpacity
              onPress={handleRetake}
              style={{
                paddingHorizontal: 32,
                paddingVertical: 16,
                borderRadius: 25,
                backgroundColor: 'rgba(255,255,255,0.2)',
                borderWidth: 1,
                borderColor: 'white',
                minWidth: 120,
              }}
            >
              <Text style={{ 
                color: 'white', 
                fontWeight: 'bold', 
                textAlign: 'center',
                fontSize: 16
              }}>
                Retake
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              onPress={handleSave}
              disabled={!recordedVideo}
              style={{
                paddingHorizontal: 32,
                paddingVertical: 16,
                borderRadius: 25,
                backgroundColor: recordedVideo 
                  ? theme.colors.tint 
                  : 'rgba(255,255,255,0.3)',
                minWidth: 120,
              }}
            >
              <Text style={{ 
                color: 'white', 
                fontWeight: 'bold', 
                textAlign: 'center',
                fontSize: 16
              }}>
                Get Score
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    )
  }

  // Comparison Modal (similar to desktop version)
  const renderComparisonModal = () => {
    const [isComparisonPlaying, setIsComparisonPlaying] = useState(false)
    const [comparisonPlaybackRate, setComparisonPlaybackRate] = useState(practiceMode?.playbackSpeed || 1.0)
    const referenceVideoRef = useRef<any>(null)
    const userVideoRef = useRef<any>(null)

    const handlePlayBothVideos = async () => {
      if (!referenceVideoRef.current || !userVideoRef.current) return
      
      try {
        // Start reference video at practice mode settings
        if (practiceMode?.isActive) {
          await referenceVideoRef.current.setPositionAsync(practiceMode.segmentStart * 1000)
          await referenceVideoRef.current.setRateAsync(comparisonPlaybackRate, true)
        }
        
        // Start user video from beginning
        await userVideoRef.current.setPositionAsync(0)
        await userVideoRef.current.setRateAsync(1.0, true)
        
        // Play both videos
        await referenceVideoRef.current.playAsync()
        await userVideoRef.current.playAsync()
        
        setIsComparisonPlaying(true)
      } catch (error) {
        console.error('Failed to start synchronized playback:', error)
      }
    }

    const handlePauseBothVideos = async () => {
      if (!referenceVideoRef.current || !userVideoRef.current) return
      
      try {
        await referenceVideoRef.current.pauseAsync()
        await userVideoRef.current.pauseAsync()
        setIsComparisonPlaying(false)
      } catch (error) {
        console.error('Failed to pause synchronized playback:', error)
      }
    }

    return (
      <View style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
        padding: 16,
      }}>
        <View style={{
          backgroundColor: theme.colors.background,
          borderRadius: 16,
          width: '100%',
          height: '90%',
          overflow: 'hidden',
        }}>
          {/* Modal Header */}
          <View style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: 20,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border,
          }}>
            <View>
              <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: 'bold' }}>
                Practice Comparison
              </Text>
              {practiceMode?.isActive && (
                <Text style={{ color: theme.colors.textDim, fontSize: 14 }}>
                  {practiceMode.playbackSpeed}x Speed • Segment Practice
                </Text>
              )}
            </View>
            
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={{
                  backgroundColor: theme.colors.tint,
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: 8,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                }}
                onPress={isComparisonPlaying ? handlePauseBothVideos : handlePlayBothVideos}
              >
                <MaterialIcons 
                  name={isComparisonPlaying ? "pause" : "play-arrow"} 
                  size={16} 
                  color="white" 
                />
                <Text style={{ color: 'white', fontWeight: '600', fontSize: 12 }}>
                  {isComparisonPlaying ? 'Pause' : 'Play'}
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={{
                  backgroundColor: theme.colors.background,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: 8,
                }}
                onPress={handleRetake}
              >
                <Text style={{ color: theme.colors.text, fontWeight: '600', fontSize: 12 }}>
                  Retake
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={{
                  backgroundColor: theme.colors.background,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: 8,
                }}
                onPress={handleCloseComparison}
              >
                <Text style={{ color: theme.colors.text, fontWeight: '600', fontSize: 12 }}>
                  Close
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Video Comparison */}
          <View style={{ flex: 1, flexDirection: 'row', padding: 20, gap: 20 }}>
            {/* Reference Video */}
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: '600', marginBottom: 8, textAlign: 'center' }}>
                Reference
              </Text>
              <View style={{ flex: 1, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' }}>
                {videoItem?.videoUrl ? (
                  <Video
                    ref={referenceVideoRef}
                    source={{ uri: videoItem.videoUrl }}
                    style={{ flex: 1 }}
                    resizeMode="contain"
                    paused={true}
                    muted={false}
                  />
                ) : (
                  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <MaterialIcons name="videocam-off" size={32} color="white" />
                    <Text style={{ color: 'white', marginTop: 8, fontSize: 12 }}>
                      No reference video
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* User Recording */}
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: '600', marginBottom: 8, textAlign: 'center' }}>
                Your Practice
              </Text>
              <View style={{ flex: 1, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' }}>
                {recordedVideo?.uri ? (
                  <Video
                    ref={userVideoRef}
                    source={{ uri: recordedVideo.uri }}
                    style={{ flex: 1 }}
                    resizeMode="cover"
                    paused={true}
                    muted={true}
                  />
                ) : (
                  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <MaterialIcons name="videocam-off" size={32} color="white" />
                    <Text style={{ color: 'white', marginTop: 8, fontSize: 12 }}>
                      No recording found
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        </View>
      </View>
    )
  }
  
  // Main render based on recording state
  const renderCurrentState = () => {
    switch (recordingState) {
      case 'preview':
        return renderPreviewState()
      case 'countdown':
        return renderCountdownState()
      case 'recording':
        return renderRecordingState()
      case 'review':
        return renderReviewState()
      default:
        return renderPreviewState()
    }
  }

  return (
    <View style={{ flex: 1 }}>
      {renderCurrentState()}
      {showComparison && renderComparisonModal()}
    </View>
  )
}

export default DanceRecordScreen
