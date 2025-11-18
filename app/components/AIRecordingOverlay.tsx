import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { View, Text, TouchableOpacity, Dimensions, StatusBar, Alert, Modal, ActivityIndicator, Linking, Platform, Animated } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import Video from 'react-native-video'
import Slider from '@react-native-community/slider'
import * as FileSystem from 'expo-file-system'
import { uploadTempVideo, getDanceScore, stitchVideos } from '@/infra/api/endpoints/video.api'
import { BlurView } from 'expo-blur'
import * as MediaLibrary from 'expo-media-library'
import { realtimeFeedbackService, FeedbackState } from '@/services/realtimeFeedback'
import { detectPoseFromFrame } from '@/services/nativePoseDetection'
import { extractPosesFromNativeVideo } from '@/utils/nativeVideoPoseExtraction'
import { PoseLandmarks } from '@/services/poseDetection'

// CRITICAL: Static imports for worklet transformation
// Vision Camera v4 uses react-native-worklets-core for worklet bridges
import { Worklets } from 'react-native-worklets-core'

// CRITICAL: Import VisionCameraProxy to trigger installFrameProcessorBindings()
// This should inject global.VisionCameraProxy into worklet contexts
import { VisionCameraProxy } from 'react-native-vision-camera'

// Static imports from react-native-vision-camera for proper worklet transformation
// CRITICAL: Must use exact names (not aliased) for Babel plugin to recognize and transform worklets
// Component returns early for web, so these will never be called on web
import { 
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCameraFormat,
  useFrameProcessor,
  runAtTargetFps
} from 'react-native-vision-camera'

// CRITICAL: Ensure VisionCameraProxy is initialized before component mounts
// This triggers installFrameProcessorBindings() which injects global.VisionCameraProxy into worklets
if (Platform.OS !== 'web' && VisionCameraProxy) {
  console.log('✅ VisionCameraProxy imported in AIRecordingOverlay')
  // Access VisionCameraProxy to trigger initialization
  // This ensures installFrameProcessorBindings() is called
  try {
    const testAccess = VisionCameraProxy.initFrameProcessorPlugin
    if (typeof testAccess === 'function') {
      console.log('✅ VisionCameraProxy.initFrameProcessorPlugin is available')
    }
  } catch (error) {
    console.error('❌ Error accessing VisionCameraProxy:', error)
  }
}

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window')

type RecordingState = 'loading' | 'preview' | 'countdown' | 'recording' | 'review' | 'hidden'

// Helper function to get color from score (0-100)
// Gradient: Red (0) -> Orange (25) -> Yellow (50) -> Green (100)
const getColorFromScore = (score: number): string => {
  // Clamp score to 0-100
  const clampedScore = Math.max(0, Math.min(100, score))
  
  if (clampedScore >= 75) {
    // Green: Good match (75-100)
    return '#00FF00'
  } else if (clampedScore >= 50) {
    // Yellow-Green: Decent match (50-75)
    // Interpolate between yellow (#FFFF00) and green (#00FF00)
    const ratio = (clampedScore - 50) / 25
    const red = Math.round(255 * (1 - ratio))
    const green = 255
    return `rgb(${red}, ${green}, 0)`
  } else if (clampedScore >= 25) {
    // Orange: Needs improvement (25-50)
    // Interpolate between red (#FF0000) and yellow (#FFFF00)
    const ratio = (clampedScore - 25) / 25
    const red = 255
    const green = Math.round(255 * ratio)
    return `rgb(${red}, ${green}, 0)`
  } else {
    // Red: Poor match (0-25)
    // Interpolate between dark red (#CC0000) and red (#FF0000)
    const ratio = clampedScore / 25
    const red = Math.round(204 + 51 * ratio)
    return `rgb(${red}, 0, 0)`
  }
}

interface RecordingOverlayProps {
  visible: boolean
  videoUrl: string
  initialTimestamp?: number
  practiceMode?: {
    isActive: boolean
    segmentStart: number
    segmentEnd: number
    playbackSpeed: number
    isLooping: boolean
  }
  preExtractedPoses?: PoseLandmarks[] // Pre-extracted poses to skip extraction in overlay
  onClose: () => void
  onSave?: (videoUri: string, duration: number) => void
}

interface RecordedVideo {
  uri: string
  duration: number
}

export function AIRecordingOverlay({
  visible,
  videoUrl,
  initialTimestamp = 0,
  practiceMode,
  preExtractedPoses,
  onClose,
  onSave
}: RecordingOverlayProps) {
  const { theme } = useAppTheme()
  
  // Web platform check - return early with message
  if (Platform.OS === 'web') {
    return (
      <Modal visible={visible} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <MaterialIcons name="info" size={64} color="#FFD700" style={{ marginBottom: 20 }} />
          <Text style={{ color: '#fff', fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 16 }}>
            Recording Not Available on Web
          </Text>
          <Text style={{ color: '#ccc', fontSize: 16, textAlign: 'center', marginBottom: 32, lineHeight: 24 }}>
            The native recording feature requires a mobile device.{'\n\n'}
            Please use the Challenge Recording screen instead, or access this feature from the iOS/Android app.
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={{ backgroundColor: theme.colors.tint, paddingHorizontal: 32, paddingVertical: 16, borderRadius: 12 }}
          >
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '600' }}>Close</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    )
  }
  
  // Recording flow state
  const [recordingState, setRecordingState] = useState<RecordingState>('loading')
  const [countdownNumber, setCountdownNumber] = useState(5)
  const [recordedVideo, setRecordedVideo] = useState<RecordedVideo | null>(null)
  const [isRecordingActive, setIsRecordingActive] = useState<boolean>(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const [recordingStartTime, setRecordingStartTime] = useState<number>(0)
  const [cameraReady, setCameraReady] = useState<boolean>(false)
  const [referenceVideoLoaded, setReferenceVideoLoaded] = useState<boolean>(false)
  const [referenceVideoSeeked, setReferenceVideoSeeked] = useState<boolean>(false)
  const [referenceVideoPaused, setReferenceVideoPaused] = useState<boolean>(true)
  const [loadingTimeout, setLoadingTimeout] = useState<boolean>(false)
  const [loadingStatus, setLoadingStatus] = useState<string>('Initializing...')
  
  // AI/Feedback states
  const [feedbackInitialized, setFeedbackInitialized] = useState<boolean>(false)
  const [aiEnabled, setAiEnabled] = useState<boolean>(true) // AI is enabled by default
  const [onDeviceScore, setOnDeviceScore] = useState<number>(0)
  const [onDeviceFeedback, setOnDeviceFeedback] = useState<FeedbackState | null>(null)
  const [feedbackError, setFeedbackError] = useState<string>('')
  const [showGreatFeedback, setShowGreatFeedback] = useState<boolean>(false)
  const [extractingPoses, setExtractingPoses] = useState<boolean>(false)
  const [extractionProgress, setExtractionProgress] = useState<number>(0)
  const greatFeedbackAnim = useRef(new Animated.Value(0)).current
  const scoreHistoryRef = useRef<number[]>([]) // Track score history for review drawer
  const [currentPose, setCurrentPose] = useState<PoseLandmarks | null>(null) // Current detected pose for skeleton overlay
  const [viewMode, setViewMode] = useState<'side-by-side' | 'pip' | 'pip-reverse'>('side-by-side') // View mode: side-by-side, picture-in-picture, or reverse PIP (user as background)
  const [showViewModeDropdown, setShowViewModeDropdown] = useState<boolean>(false) // Show view mode dropdown menu
  const [isSwitchingViewMode, setIsSwitchingViewMode] = useState<boolean>(false) // Track if we're switching view modes to prevent camera conflicts
  const viewModeSwitchTimer = useRef<NodeJS.Timeout | null>(null) // Timer for view mode switching delay
  const [showStepBackToast, setShowStepBackToast] = useState<boolean>(false) // Show toast when user needs to step back
  const stepBackToastTimer = useRef<NodeJS.Timeout | null>(null)
  const [videoError, setVideoError] = useState<string | null>(null) // Track video loading errors
  const [skeletonDetected, setSkeletonDetected] = useState<boolean>(false) // Track if user skeleton is properly detected
  const [detectionQuality, setDetectionQuality] = useState<number>(0) // Track detection quality (0-100)
  const lastSkeletonLogRef = useRef<string | null>(null) // Track last skeleton overlay log to avoid spam
  
  // Reference video skeleton overlay state
  const extractedPosesRef = useRef<PoseLandmarks[]>([]) // Store extracted poses for reference video skeleton
  const [referenceVideoTime, setReferenceVideoTime] = useState<number>(0) // Current reference video playback time
  const [currentReferencePose, setCurrentReferencePose] = useState<PoseLandmarks | null>(null) // Current pose for reference video skeleton
  
  // Vision Camera setup (only on native)
  const { hasPermission: visionCameraPermission, requestPermission: requestVisionCameraPermission } = useCameraPermission()
  const frontDevice = useCameraDevice('front')
  const cameraFormat = useCameraFormat(frontDevice, [
    { videoResolution: { width: 1920, height: 1080 } },  // Force Full HD 1080p
    { fps: 30 },                                          // Smooth 30 FPS
    { videoStabilizationMode: 'auto' },                  // Reduce shake for better quality
  ])
  
  
  // Refs
  const referenceVideoRef = useRef<any>(null)
  const cameraRef = useRef<any>(null)
  const recordingTimer = useRef<NodeJS.Timeout | null>(null)
  const countdownTimer = useRef<NodeJS.Timeout | null>(null)
  const cameraReadyRef = useRef<boolean>(false)
  const isStartingRecording = useRef<boolean>(false)
  const loadingTimeoutTimer = useRef<NodeJS.Timeout | null>(null)
  const seekAttemptTimer = useRef<NodeJS.Timeout | null>(null)
  const frameProcessorRef = useRef<any>(null)
  
  // Sync cameraReady state with ref
  useEffect(() => {
    cameraReadyRef.current = cameraReady
  }, [cameraReady])
  
  // Reset camera ready state when view mode changes to allow proper reinitialization
  // Add a delay to ensure the previous camera is fully deactivated before activating the new one
  useEffect(() => {
    // Skip on initial mount
    if (!cameraReadyRef.current) {
      return
    }
    
    // Clear any existing switch timer
    if (viewModeSwitchTimer.current) {
      clearTimeout(viewModeSwitchTimer.current)
      viewModeSwitchTimer.current = null
    }
    
    // When switching view modes, set switching state and reset camera ready
    setIsSwitchingViewMode(true)
    setCameraReady(false)
    cameraReadyRef.current = false
    
    // Longer delay (500ms) to ensure previous camera instance is fully unmounted before new one initializes
    // This prevents camera device conflicts when switching between modes
    // Increased delay specifically for Reverse PIP which seems to need more time
    viewModeSwitchTimer.current = setTimeout(() => {
      setIsSwitchingViewMode(false)
      viewModeSwitchTimer.current = null
      // Camera will be ready again when the new Camera component calls onInitialized
    }, 500)
    
    return () => {
      if (viewModeSwitchTimer.current) {
        clearTimeout(viewModeSwitchTimer.current)
        viewModeSwitchTimer.current = null
      }
    }
  }, [viewMode])
  
  // State machine: Transition from LOADING to PREVIEW when prerequisites are met
  useEffect(() => {
    if (recordingState === 'loading') {
      // Update loading status based on what's ready
      if (!cameraReady) {
        setLoadingStatus('Preparing camera...')
      } else if (!referenceVideoLoaded) {
        setLoadingStatus('Loading video...')
      } else if (!referenceVideoSeeked) {
        setLoadingStatus('Preparing video...')
      }
      
      // Transition to preview when all ready
      if (cameraReady && referenceVideoLoaded && referenceVideoSeeked) {
        // Clear loading timeout
        if (loadingTimeoutTimer.current) {
          clearTimeout(loadingTimeoutTimer.current)
          loadingTimeoutTimer.current = null
        }
        
        setRecordingState('preview')
      }
    }
  }, [recordingState, cameraReady, referenceVideoLoaded, referenceVideoSeeked])
  
  // Clean up old recordings from cache directory on mount
  useEffect(() => {
    const cleanupOldRecordings = async () => {
      try {
        const recordingsDir = FileSystem.cacheDirectory + 'recordings/'
        const dirInfo = await FileSystem.getInfoAsync(recordingsDir)
        
        if (dirInfo.exists) {
          const files = await FileSystem.readDirectoryAsync(recordingsDir)
          
          for (const file of files) {
            try {
              await FileSystem.deleteAsync(recordingsDir + file, { idempotent: true })
            } catch (err) {
              // Ignore deletion errors
            }
          }
        }
      } catch (error) {
        // No old recordings to clean up
      }
    }
    
    if (visible) {
      cleanupOldRecordings()
    }
  }, [visible])
  
  // Helper function to copy recording from tmp to cache (writable directory)
  const copyRecordingToCache = useCallback(async (tmpPath: string): Promise<string | null> => {
    try {
      // Ensure recordings directory exists in cache
      const recordingsDir = FileSystem.cacheDirectory + 'recordings/'
      await FileSystem.makeDirectoryAsync(recordingsDir, { intermediates: true })
      
      // Create safe filename using timestamp
      const safeName = `recording_${Date.now()}.mov`
      const cachePath = recordingsDir + safeName
      
      // Copy from tmp to cache directory
      await FileSystem.copyAsync({ from: tmpPath, to: cachePath })
      return cachePath
    } catch (error) {
      console.error('❌ Failed to copy recording to cache:', error)
      return null
    }
  }, [])
  
  // Helper function to delete recorded video file from cache
  const deleteRecordedVideo = useCallback(async (videoUri?: string) => {
    const uriToDelete = videoUri || recordedVideo?.uri
    if (!uriToDelete) return
    
    try {
      // Only delete if it's in our writable cache directory
      // Check for both /Caches/ (iOS) and /caches/ variations
      const isInCache = uriToDelete.includes('/Caches/') || 
                        uriToDelete.includes('/caches/') || 
                        uriToDelete.includes('/Cache/') ||
                        uriToDelete.includes('cacheDirectory')
      
      if (!isInCache) {
        // Video is in /tmp - iOS will clean it up automatically
        return
      }
      
      // Check if file exists
      const fileInfo = await FileSystem.getInfoAsync(uriToDelete)
      if (fileInfo.exists) {
        await FileSystem.deleteAsync(uriToDelete, { idempotent: true })
      }
    } catch (error) {
      console.error('⚠️ Error deleting video file:', error)
      // Non-critical error - don't crash the app
    }
  }, [recordedVideo])
  
  // Request permissions and start countdown when overlay becomes visible
  useEffect(() => {
    let isSetup = false
    
    const setupCamera = async () => {
      if (!visible || isSetup) {
        if (!visible) cleanup()
        return
      }

      isSetup = true
      
      // Request permissions if not granted
      if (visionCameraPermission === false || visionCameraPermission === null) {
        const granted = await requestVisionCameraPermission()
        
        if (!granted) {
          console.error('❌ Camera permission denied')
          Alert.alert(
            'Camera Permission Required',
            'Please grant camera permission to record videos.',
            [{ text: 'OK', onPress: onClose }]
          )
          return
        }
      }
      
      // Check if device is available
      if (!frontDevice) {
        console.error('❌ No front camera device found')
        Alert.alert(
          'Camera Not Available',
          'Front camera not found. Please use a physical device.',
          [{ text: 'OK', onPress: onClose }]
        )
        return
      }
      
      // Start in loading state - will auto-transition to preview when ready
      setRecordingState('loading')
      setCountdownNumber(5)
      setCameraReady(false)
      setReferenceVideoLoaded(false)
      setReferenceVideoSeeked(false)
      setLoadingTimeout(false)
      setLoadingStatus('Initializing...')
      cameraReadyRef.current = false
      
      // Always reset to side-by-side mode when overlay opens (default mode)
      setViewMode('side-by-side')
      
      // Set 5-second initial timeout for loading state
      loadingTimeoutTimer.current = setTimeout(() => {
        setLoadingTimeout(true)
        setLoadingStatus('Taking longer than usual...')
      }, 5000)
    }
    
    setupCamera()
  }, [visible])

  // Initialize AI/Feedback service when overlay becomes visible
  useEffect(() => {
    if (!visible || !aiEnabled) {
      // Cleanup feedback service when overlay closes
      if (!visible && feedbackInitialized) {
        realtimeFeedbackService.stop()
        realtimeFeedbackService.dispose().catch(console.error)
        setFeedbackInitialized(false)
      }
      return
    }

    const initAIFeedback = async () => {
      try {
        console.log('🚀 Initializing AI feedback for AIRecordingOverlay...')
        setFeedbackError('')
        
        let poses: PoseLandmarks[]
        
        // Use pre-extracted poses if provided, otherwise extract now
        if (preExtractedPoses && preExtractedPoses.length > 0) {
          console.log(`✅ Using pre-extracted poses: ${preExtractedPoses.length} poses`)
          poses = preExtractedPoses
          setExtractingPoses(false)
          setExtractionProgress(100)
          setLoadingStatus('AI ready')
        } else {
          setExtractingPoses(true)
          setExtractionProgress(0)

          // Extract poses from reference video
          console.log('📹 Extracting poses from reference video...')
          console.log(`   Video URL: ${videoUrl}`)
          console.log(`   Segment: ${practiceMode?.isActive ? practiceMode.segmentStart : 0}s - ${practiceMode?.isActive ? practiceMode.segmentEnd : 'end'}`)
          console.log(`   Frame rate: 30 fps`)
          
          poses = await extractPosesFromNativeVideo(videoUrl, {
            segmentStart: practiceMode?.isActive ? practiceMode.segmentStart : 0,
            segmentEnd: practiceMode?.isActive ? practiceMode.segmentEnd : undefined,
            frameRate: 30,
            onProgress: (progress) => {
              setExtractionProgress(progress)
              setLoadingStatus(`Extracting poses... ${Math.round(progress)}%`)
              // Log progress milestones
              if (progress > 0 && Math.round(progress) % 25 === 0) {
                console.log(`📊 Pose extraction progress: ${Math.round(progress)}%`)
              }
            }
          })

          setExtractingPoses(false)
          console.log(`✅ Pose extraction complete: ${poses.length} poses extracted`)
        }

        if (poses.length === 0) {
          console.warn('⚠️ No poses extracted - AI feedback will be disabled')
          console.log('🔴 AI Disabled: No poses extracted from reference video')
          setAiEnabled(false)
          setFeedbackError('Pose extraction unavailable')
          setFeedbackInitialized(false)
          return
        }

        console.log(`✅ Successfully extracted ${poses.length} poses from reference video`)
        console.log(`🎯 AI Enabled: Initializing real-time feedback service...`)

        // Store extracted poses for reference video skeleton overlay
        extractedPosesRef.current = poses
        console.log(`📊 Stored ${poses.length} poses for reference video skeleton overlay`)

        // Initialize feedback service with extracted poses
        await realtimeFeedbackService.initializeWithPoses(poses, {
          windowSize: 30,
          smoothingFactor: 0.3,
          minConfidence: 0.5,
          targetFPS: 30,
          segmentStart: practiceMode?.isActive ? practiceMode.segmentStart : undefined,
          segmentEnd: practiceMode?.isActive ? practiceMode.segmentEnd : undefined,
        })

        console.log('✅ Real-time feedback service initialized with poses')

        // Register callback for score updates
        realtimeFeedbackService.onFeedback((feedback) => {
          setOnDeviceFeedback(feedback)
          setOnDeviceScore(feedback.currentScore)

          // Show "Great!" animation when score spikes above 75
          if (feedback.currentScore > 75 && !showGreatFeedback) {
            setShowGreatFeedback(true)
            // Animate "Great!" feedback
            Animated.sequence([
              Animated.spring(greatFeedbackAnim, {
                toValue: 1,
                tension: 100,
                friction: 8,
                useNativeDriver: true,
              }),
              Animated.delay(1500),
              Animated.timing(greatFeedbackAnim, {
                toValue: 0,
                duration: 300,
                useNativeDriver: true,
              }),
            ]).start(() => {
              setShowGreatFeedback(false)
            })
          }

          // Track score history for review drawer
          scoreHistoryRef.current.push(feedback.currentScore)
        })

        setFeedbackInitialized(true)
        console.log('✅ AI feedback initialized successfully')
        console.log('🟢 AI Status: ENABLED and ready for pose detection')
        console.log('📹 Starting pose detection on user camera feed...')
        
        // Start the feedback service in preview mode to warm up scoring
        // This allows scores to accumulate so they appear immediately when recording starts
        try {
          realtimeFeedbackService.start()
          console.log('▶️ AI feedback service started in preview mode (warming up scoring)')
        } catch (error) {
          console.warn('⚠️ Could not start feedback service in preview mode:', error)
          // Continue anyway - service will start when recording begins
        }
        
        // Check if native pose detection is available and log status
        try {
          const { isNativePoseDetectionAvailable } = await import('@/services/nativePoseDetection')
          const nativeAvailable = isNativePoseDetectionAvailable()
          console.log(`📷 Native pose detection available: ${nativeAvailable ? 'YES ✓' : 'NO ✗'}`)
          if (!nativeAvailable) {
            console.warn('⚠️ vision-camera-pose-detector not installed - skeleton overlay will not work')
            console.warn('   To enable pose detection:')
            console.warn('   1. Install: npm install vision-camera-pose-detector')
            console.warn('   2. iOS: cd ios && pod install && cd ..')
            console.warn('   3. Rebuild the app')
            // Show warning in detection widget
            setFeedbackError('Pose detection library not installed')
          }
        } catch (checkError) {
          console.warn('⚠️ Could not check native pose detection availability:', checkError)
        }
      } catch (error) {
        console.error('❌ Failed to initialize AI feedback:', error)
        console.log('🔴 AI Disabled: Initialization failed')
        setFeedbackError(error instanceof Error ? error.message : 'Initialization failed')
        setAiEnabled(false)
        setFeedbackInitialized(false)
        setExtractingPoses(false)
      }
    }

    initAIFeedback()
  }, [visible, aiEnabled, videoUrl, practiceMode, preExtractedPoses])
  
  // Cleanup function
  const cleanup = useCallback(async () => {
    // Delete recorded video file if it exists
    await deleteRecordedVideo()
    
    // Clear timers
    if (recordingTimer.current) {
      clearInterval(recordingTimer.current)
      recordingTimer.current = null
    }
    if (countdownTimer.current) {
      clearInterval(countdownTimer.current)
      countdownTimer.current = null
    }
    if (loadingTimeoutTimer.current) {
      clearTimeout(loadingTimeoutTimer.current)
      loadingTimeoutTimer.current = null
    }
    if (seekAttemptTimer.current) {
      clearTimeout(seekAttemptTimer.current)
      seekAttemptTimer.current = null
    }
    if (stepBackToastTimer.current) {
      clearTimeout(stepBackToastTimer.current)
      stepBackToastTimer.current = null
    }
    if (viewModeSwitchTimer.current) {
      clearTimeout(viewModeSwitchTimer.current)
      viewModeSwitchTimer.current = null
    }
    
    // Reset all state
    setRecordingState('hidden')
    setCountdownNumber(5)
    setIsRecordingActive(false)
    setRecordingTime(0)
    setRecordedVideo(null)
    setCameraReady(false)
    setReferenceVideoLoaded(false)
    setReferenceVideoSeeked(false)
    setReferenceVideoPaused(true)
    cameraReadyRef.current = false
    isStartingRecording.current = false
    setIsSwitchingViewMode(false)
    
    // Cleanup AI feedback
    if (feedbackInitialized) {
      realtimeFeedbackService.stop()
      realtimeFeedbackService.dispose().catch(console.error)
    }
    setFeedbackInitialized(false)
    setOnDeviceScore(0)
    setOnDeviceFeedback(null)
    scoreHistoryRef.current = []
    setShowGreatFeedback(false)
    greatFeedbackAnim.setValue(0)
    setCurrentPose(null) // Reset skeleton overlay
    setShowStepBackToast(false) // Reset toast
    setVideoError(null) // Reset video error
    setSkeletonDetected(false) // Reset skeleton detection
    setDetectionQuality(0) // Reset detection quality
    lastSkeletonLogRef.current = null // Reset skeleton log ref
    
    // Reset view mode to default (side-by-side) when overlay closes
    setViewMode('side-by-side')
    setShowViewModeDropdown(false)
  }, [deleteRecordedVideo, feedbackInitialized])
  
  // Start countdown
  const startCountdown = useCallback(() => {
    // Clear any existing countdown timer
    if (countdownTimer.current) {
      clearInterval(countdownTimer.current)
      countdownTimer.current = null
    }
    
    setCountdownNumber(5)
    
    countdownTimer.current = setInterval(() => {
      setCountdownNumber(prev => {
        if (prev >= 8) {
          // Countdown finished, start recording
          if (countdownTimer.current) {
            clearInterval(countdownTimer.current)
            countdownTimer.current = null
          }
          startRecording()
          return 8
        }
        return prev + 1
      })
    }, 600) // 600ms per count
  }, [])
  
  // Frame processor callback (JS side)
  const handlePoseDetected = useCallback((pose: any, timestamp: number) => {
    if (aiEnabled && feedbackInitialized) {
      // Store current pose for skeleton visualization (always show when detected)
      const hadPose = currentPose !== null
      setCurrentPose(pose)
      
      // Log when pose is first detected or when pose changes significantly
      if (!hadPose && pose && pose.landmarks) {
        console.log('🎯 Pose detected on user camera feed')
      }
      
      // Check if pose detection is working (enough visible landmarks)
      if (pose && pose.landmarks) {
        const visibleLandmarks = pose.landmarks.filter(
          (kp: any) => kp && kp.visibility && kp.visibility > 0.3
        )
        
        // Calculate detection quality (based on number of visible landmarks)
        // We need at least 20 landmarks (out of 33) for good detection
        const quality = Math.min(100, (visibleLandmarks.length / 20) * 100)
        setDetectionQuality(quality)
        
        // Consider skeleton detected if we have at least 20 visible landmarks
        const isDetected = visibleLandmarks.length >= 20
        const wasDetected = skeletonDetected
        
        // Log when detection status changes
        if (!wasDetected && isDetected) {
          console.log('✅ Skeleton overlay: Full body detected (20+ landmarks visible)')
          console.log('📊 Skeleton Overlay: Rendering on user camera feed')
        } else if (wasDetected && !isDetected) {
          console.log('⚠️ Skeleton overlay: Body detection lost (too few landmarks)')
        }
        
        setSkeletonDetected(isDetected)
        
        // Log skeleton overlay rendering periodically (every 30 frames ~ 1 second at 30fps)
        if (visibleLandmarks.length >= 10 && Math.random() < 0.033) {
          console.log(`🦴 Skeleton Overlay Active: ${visibleLandmarks.length}/33 landmarks visible (${Math.round(quality)}% quality)`)
        }
        
        // If too few landmarks detected, show step back toast (only during recording)
        if (visibleLandmarks.length < 10 && recordingState === 'recording') {
          if (!showStepBackToast) {
            setShowStepBackToast(true)
            // Auto-hide toast after 3 seconds
            if (stepBackToastTimer.current) {
              clearTimeout(stepBackToastTimer.current)
            }
            stepBackToastTimer.current = setTimeout(() => {
              setShowStepBackToast(false)
              stepBackToastTimer.current = null
            }, 3000)
          }
        } else if (visibleLandmarks.length >= 10 && showStepBackToast) {
          // Hide toast when detection improves
          setShowStepBackToast(false)
          if (stepBackToastTimer.current) {
            clearTimeout(stepBackToastTimer.current)
            stepBackToastTimer.current = null
          }
        }
      } else {
        // No landmarks detected
        if (currentPose !== null) {
          console.log('⚠️ Skeleton Overlay: Pose lost - no landmarks detected')
        }
        setSkeletonDetected(false)
        setDetectionQuality(0)
      }
      
      // Process frame for scoring (during recording, or in preview to warm up the scoring system)
      // Start processing frames in preview mode so scores appear immediately when recording starts
      if (isRecordingActive || recordingState === 'preview') {
        realtimeFeedbackService.processFrame(pose, timestamp).catch((error) => {
          console.error('Frame processing error:', error)
        })
      }
    } else if (!aiEnabled) {
      // Log when AI is disabled but pose detection is attempted
      if (Math.random() < 0.01) { // Log occasionally to avoid spam
        console.log('⚠️ Pose detection attempted but AI is disabled')
      }
    } else if (!feedbackInitialized) {
      // Log when feedback is not initialized
      if (Math.random() < 0.01) { // Log occasionally to avoid spam
        console.log('⚠️ Pose detection attempted but feedback not initialized')
      }
    }
  }, [aiEnabled, feedbackInitialized, isRecordingActive, recordingState, showStepBackToast, currentPose, skeletonDetected])

  // Create worklet bridge for calling JS function from worklet context
  // CRITICAL: Vision Camera v4 uses react-native-worklets-core for worklet bridges
  // This must be created outside the worklet and memoized to avoid recreation
  const handlePoseDetectedWorklet = useMemo(() => {
    if (Platform.OS === 'web') {
      return handlePoseDetected // Web doesn't need worklet bridge
    }
    return Worklets.createRunOnJS(handlePoseDetected)
  }, [handlePoseDetected])

  // Create worklet bridges for logging (created once, reused)
  const logPoseNotDetectedWorklet = useMemo(() => {
    if (Platform.OS === 'web') {
      return (frameCount: number) => console.log(`📷 Frame processor: No pose detected from frame #${frameCount}`)
    }
    return Worklets.createRunOnJS((frameCount: number) => {
      console.log(`📷 Frame processor: No pose detected from frame #${frameCount}`)
    })
  }, [])

  // Function to find matching pose for reference video based on playback time
  const findReferencePoseByTime = useCallback((videoTime: number): PoseLandmarks | null => {
    if (!extractedPosesRef.current || extractedPosesRef.current.length === 0) {
      return null
    }

    // Convert video time to milliseconds (poses timestamps are in milliseconds)
    const targetTime = videoTime * 1000

    // Binary search for closest pose timestamp
    const poses = extractedPosesRef.current
    let left = 0
    let right = poses.length - 1
    let closestPose: PoseLandmarks | null = null
    let minDiff = Infinity

    while (left <= right) {
      const mid = Math.floor((left + right) / 2)
      const poseTime = poses[mid].timestamp

      const diff = Math.abs(poseTime - targetTime)
      if (diff < minDiff) {
        minDiff = diff
        closestPose = poses[mid]
      }

      if (poseTime < targetTime) {
        left = mid + 1
      } else {
        right = mid - 1
      }
    }

    // Only return pose if it's within 100ms (one frame at 30fps is ~33ms, so 100ms is reasonable)
    if (closestPose && minDiff < 100) {
      return closestPose
    }

    return null
  }, [])

  // Worklet-safe logging functions (exposed globally for worklet access)
  const logPoseInitWorklet = useMemo(() => {
    if (Platform.OS === 'web') {
      return (status: string) => {
        console.log(`🔧 Plugin init in worklet: ${status}`)
      }
    }
    const fn = Worklets.createRunOnJS((status: string) => {
      console.log(`🔧 Plugin init in worklet: ${status}`)
      if (status === 'success') {
        console.log('✅ Plugin initialized successfully in worklet context')
      } else if (status === 'null') {
        console.warn('⚠️ Plugin init returned null - plugin may not be registered')
      } else if (status && status.startsWith('no-proxy')) {
        console.warn(`⚠️ VisionCameraProxy not available in worklet context: ${status}`)
        console.warn('   This may indicate a Vision Camera v4 configuration issue')
        console.warn('   Make sure react-native-worklets-core is properly installed and configured')
      } else if (status === 'plugin-not-found') {
        console.warn('⚠️ Plugin not found in global - plugin should have been initialized in JS context')
        console.warn('   Check if vision-camera-pose-detector initialization succeeded')
      }
    })
    // Expose to global for worklet access
    // @ts-ignore
    global.__logPoseInit = fn
    return fn
  }, [])

  const logPoseErrorWorklet = useMemo(() => {
    if (Platform.OS === 'web') {
      return (error: string) => {
        console.error(`❌ Pose detection error in worklet: ${error}`)
      }
    }
    const fn = Worklets.createRunOnJS((error: string) => {
      console.error(`❌ Pose detection error in worklet: ${error}`)
    })
    // Expose to global for worklet access
    // @ts-ignore
    global.__logPoseError = fn
    return fn
  }, [])

  const logErrorWorklet = useMemo(() => {
    if (Platform.OS === 'web') {
      return (errMsg: string) => console.error('❌ Frame processor error:', errMsg)
    }
    return Worklets.createRunOnJS((errMsg: string) => {
      console.error('❌ Frame processor error:', errMsg)
    })
  }, [])

  // Frame processor for pose detection (native only)
  // CRITICAL: Must use useFrameProcessor with exact name for Babel plugin to transform 'worklet'
  // Component returns early for web, so this hook is never called on web
  const frameProcessor = useFrameProcessor((frame: any) => {
    'worklet'
    
    if (!aiEnabled || !feedbackInitialized) {
      return
    }

    try {
      // Always detect poses (for skeleton visualization), even when not recording
      // Throttle to 30fps for performance
      runAtTargetFps(30, () => {
        try {
          // Detect pose from frame
          // Pass frame timestamp (in seconds) - detectPoseFromFrame will convert to milliseconds
          // This avoids calling Date.now() in worklet context
          const frameTimestamp = frame.timestamp ? frame.timestamp * 1000 : undefined
          const pose = detectPoseFromFrame(frame, frameTimestamp)
          
          // If pose detection is not available, detectPoseFromFrame returns null
          // This is expected when vision-camera-pose-detector is not installed
          if (pose && pose.landmarks && pose.landmarks.length > 0) {
            // Process frame through feedback service (call JS function via worklet bridge)
            // Use timestamp from pose (already in milliseconds) or frame timestamp
            const timestamp = pose.timestamp || frameTimestamp || 0
            handlePoseDetectedWorklet(pose, timestamp)
          }
          // If no pose detected, log occasionally to help debug (first few frames)
          // @ts-ignore - accessing module-level variable in worklet for debug
          if (!global._poseDetectionLogCount) {
            // @ts-ignore
            global._poseDetectionLogCount = 0
          }
          // @ts-ignore
          global._poseDetectionLogCount++
          // Log first 5 frames to help debug
          // @ts-ignore
          if (global._poseDetectionLogCount <= 5 && !pose) {
            logPoseNotDetectedWorklet(global._poseDetectionLogCount)
          }
        } catch (poseError) {
          // Extract error message as string for serialization through worklet bridge
          const errorMsg = poseError && typeof poseError === 'object' && 'message' in poseError
            ? String(poseError.message)
            : poseError && typeof poseError === 'object' && 'toString' in poseError
            ? String(poseError.toString())
            : 'Unknown pose detection error'
          
          // Only log occasionally to avoid spam
          if (Math.random() < 0.001) { // ~0.1% of frames
            logErrorWorklet(`Pose detection: ${errorMsg}`)
          }
        }
      })
    } catch (error) {
      // Extract error message as string for serialization through worklet bridge
      const errorMsg = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : error && typeof error === 'object' && 'toString' in error
        ? String(error.toString())
        : 'Unknown frame processor error'
      
      // Only log occasionally to avoid spam
      if (Math.random() < 0.001) { // ~0.1% of frames
        logErrorWorklet(`Frame processor: ${errorMsg}`)
      }
    }
  }, [aiEnabled, feedbackInitialized, handlePoseDetectedWorklet, logErrorWorklet])
  
  // Start recording
  const startRecording = useCallback(async () => {
    // Prevent multiple calls
    if (isStartingRecording.current || isRecordingActive) {
      return
    }
    
    isStartingRecording.current = true
    
    try {
      // Wait for camera to be ready (with timeout) - use ref for latest value
      if (!cameraReadyRef.current) {
        let attempts = 0
        const maxAttempts = 30 // 3 seconds
        
        while (!cameraReadyRef.current && attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 100))
          attempts++
        }
        
        if (!cameraReadyRef.current) {
          console.error('❌ Camera still not ready after waiting')
          isStartingRecording.current = false
          Alert.alert('Camera Not Ready', 'Camera failed to initialize. Please try again.')
          onClose()
          return
        }
      }
      
      if (!cameraRef.current) {
        console.error('❌ Camera ref not available')
        isStartingRecording.current = false
        Alert.alert('Camera Error', 'Camera reference not found')
        onClose()
        return
      }
      
      setRecordingState('recording')
      setIsRecordingActive(false)
      setRecordingTime(0)
      setRecordingStartTime(Date.now())
      
      // Reset score history for new recording
      scoreHistoryRef.current = []
      setOnDeviceScore(0)
      setShowGreatFeedback(false)
      greatFeedbackAnim.setValue(0)
      setCurrentPose(null) // Reset skeleton overlay
      
      // Start AI feedback if enabled and initialized
      if (aiEnabled && feedbackInitialized) {
        console.log('🎯 Starting AI feedback...')
        realtimeFeedbackService.start()
      }
      
      // Video is already positioned at correct timestamp from preview state
      // Just unpause to start playback
      setReferenceVideoPaused(false)
      
      // Start Vision Camera recording
      await cameraRef.current.startRecording({
        onRecordingFinished: async (video: any) => {
          setIsRecordingActive(false)
          
          // Stop AI feedback
          if (aiEnabled && feedbackInitialized) {
            realtimeFeedbackService.stop()
          }
          
          if (video?.path) {
            // Prefer video.duration from camera over timer calculation
            const cameraDuration = video?.duration
            const timerDuration = (Date.now() - recordingStartTime) / 1000
            const actualDuration = cameraDuration || timerDuration
            
            // Construct proper file URI from tmp path
            const tmpUri = video.path.startsWith('file://') ? video.path : `file://${video.path}`
            
            // Copy from /tmp to writable cache directory
            const cachePath = await copyRecordingToCache(tmpUri)
            
            if (cachePath) {
              setRecordedVideo({ uri: cachePath, duration: actualDuration })
              setRecordingState('review')
            } else {
              console.error('❌ Failed to copy video to cache')
              Alert.alert('Error', 'Failed to save recording. Please try again.')
              onClose()
            }
          } else {
            console.error('❌ No video path in recording result')
          }
        },
        onRecordingError: (error: any) => {
          console.error('❌ Recording error:', error)
          setIsRecordingActive(false)
          // Stop AI feedback on error
          if (aiEnabled && feedbackInitialized) {
            realtimeFeedbackService.stop()
          }
          Alert.alert('Recording Failed', error.message)
          onClose()
        }
      })
      
      setIsRecordingActive(true)
      isStartingRecording.current = false
      
      // Start timer
      recordingTimer.current = setInterval(() => {
        setRecordingTime(prev => {
          const newTime = prev + 0.1
          if (newTime >= 30) {
            stopRecording()
          }
          return newTime
        })
      }, 100)
      
    } catch (error: any) {
      console.error('❌ Start recording error:', error)
      // Stop AI feedback on error
      if (aiEnabled && feedbackInitialized) {
        realtimeFeedbackService.stop()
      }
      isStartingRecording.current = false
      Alert.alert('Recording Failed', error.message)
      onClose()
    }
  }, [cameraReady, practiceMode, recordingStartTime, onClose, isRecordingActive, aiEnabled, feedbackInitialized])
  
  // Stop recording
  const stopRecording = useCallback(async () => {
    if (!isRecordingActive || !cameraRef.current) {
      return
    }
    
    setIsRecordingActive(false)
    
    // Stop AI feedback
    if (aiEnabled && feedbackInitialized) {
      realtimeFeedbackService.stop()
    }
    
    if (recordingTimer.current) {
      clearInterval(recordingTimer.current)
      recordingTimer.current = null
    }
    
    try {
      await cameraRef.current.stopRecording()
    } catch (error) {
      console.error('❌ Stop recording error:', error)
    }
  }, [isRecordingActive, aiEnabled, feedbackInitialized])
  
  // Auto-stop when practice segment ends with improved precision
  useEffect(() => {
    if (isRecordingActive && practiceMode?.isActive) {
      const segmentDuration = practiceMode.segmentEnd - practiceMode.segmentStart
      const adjustedDuration = segmentDuration / (practiceMode.playbackSpeed || 1.0)
      
      // Use a small tolerance (50ms) to stop slightly before to avoid overshooting
      const stopThreshold = adjustedDuration - 0.05
      
      if (recordingTime >= stopThreshold) {
        stopRecording()
      }
    }
  }, [recordingTime, isRecordingActive, practiceMode, stopRecording])
  
  // Handle save
  const handleSave = useCallback(() => {
    if (recordedVideo && onSave) {
      onSave(recordedVideo.uri, recordedVideo.duration)
    }
    onClose()
  }, [recordedVideo, onSave, onClose])
  
  // Handle retake
  const handleRetake = useCallback(async () => {
    // Delete the old video file before retaking
    await deleteRecordedVideo()
    
    // Reset state - go back to PREVIEW (video already loaded, skip loading state)
    setRecordedVideo(null)
    setRecordingTime(0)
    setRecordingState('preview')
    setCountdownNumber(5)
    setReferenceVideoPaused(true)
    isStartingRecording.current = false
    
    // Re-seek video to correct position for preview
    if (referenceVideoRef.current) {
      const seekTime = practiceMode?.isActive ? practiceMode.segmentStart : (initialTimestamp || 0)
      referenceVideoRef.current.seek(seekTime)
    }
  }, [deleteRecordedVideo, practiceMode, initialTimestamp])
  
  if (!visible) return null
  
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: 'black' }}>
        <StatusBar barStyle="light-content" hidden />
        
        {/* Practice Settings - Removed from top, will be shown above Start Recording button */}
        
        {/* Side-by-Side Layout (Default) - Portrait Container */}
        {viewMode === 'side-by-side' && !isSwitchingViewMode && (recordingState === 'loading' || recordingState === 'preview' || recordingState === 'countdown' || recordingState === 'recording') && (
          <View style={{ 
            flex: 1, 
            justifyContent: 'center', 
            alignItems: 'center',
            paddingHorizontal: 12,
          }}>
            <View style={{ 
              flexDirection: 'row', 
              width: '100%',
              height: 320,
              gap: 1,
            }}>
              {/* Left: Reference Video */}
              <View style={{ flex: 1, backgroundColor: 'black', borderRadius: 8, overflow: 'hidden', position: 'relative' }}>
                <Video
                  ref={referenceVideoRef}
                  source={{ uri: videoUrl }}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                  paused={recordingState !== 'recording'}
                  progressUpdateInterval={100}
                  repeat={false}
                  muted={false}
                  volume={1.0}
                  rate={practiceMode?.playbackSpeed || 1.0}
                  ignoreSilentSwitch="ignore"
                  playInBackground={false}
                  playWhenInactive={false}
                  onLoad={(data) => {
                    setReferenceVideoLoaded(true)
                    
                    // Seek to correct position with retry mechanism
                    if (referenceVideoRef.current) {
                      const seekTime = practiceMode?.isActive 
                        ? practiceMode.segmentStart 
                        : (initialTimestamp || 0)
                      
                      // Attempt seek with longer delay for first load
                      const attemptSeek = (attempt: number = 1) => {
                        if (referenceVideoRef.current) {
                          referenceVideoRef.current.seek(seekTime)
                          
                          // Use progressively longer delays to handle cold start
                          const delay = attempt === 1 ? 800 : 1500
                          
                          if (seekAttemptTimer.current) {
                            clearTimeout(seekAttemptTimer.current)
                          }
                          
                          seekAttemptTimer.current = setTimeout(() => {
                            setReferenceVideoSeeked(true)
                            seekAttemptTimer.current = null
                          }, delay)
                        }
                      }
                      
                      attemptSeek(1)
                    }
                  }}
                  onSeek={() => {
                    // Confirm seek was successful
                    setReferenceVideoSeeked(true)
                    
                    // Clear any pending seek timer since we got confirmation
                    if (seekAttemptTimer.current) {
                      clearTimeout(seekAttemptTimer.current)
                      seekAttemptTimer.current = null
                    }
                  }}
                  onProgress={(data) => {
                    const currentTime = data.currentTime
                    
                    // Track reference video time for skeleton overlay
                    setReferenceVideoTime(currentTime)
                    
                    // Find matching pose for current video time
                    const matchedPose = findReferencePoseByTime(currentTime)
                    if (matchedPose) {
                      setCurrentReferencePose(matchedPose)
                    } else {
                      // If no pose found, clear current reference pose
                      setCurrentReferencePose(null)
                    }
                    
                    // Monitor reference video progress during recording
                    if (recordingState === 'recording' && practiceMode?.isActive) {
                      // Auto-stop when segment end is reached
                      if (currentTime >= practiceMode.segmentEnd - 0.05) {
                        stopRecording()
                      }
                    }
                  }}
                  onEnd={() => {
                    // Auto-stop recording when reference video ends (full video mode)
                    if (recordingState === 'recording' && isRecordingActive) {
                      stopRecording()
                    }
                  }}
                  onError={(error: any) => {
                    console.error('❌ Reference video error:', error)
                    const errorCode = error?.error?.code || error?.code
                    const errorMessage = error?.error?.localizedDescription || error?.localizedDescription || error?.message || 'Unknown error'
                    
                    // Handle specific iOS error codes
                    if (errorCode === -12780 || errorMessage.includes('-12780')) {
                      setVideoError('Video codec not supported. Please try a different video format.')
                      console.warn('⚠️ Video codec error (-12780): The video format may not be compatible with this device.')
                    } else {
                      setVideoError(`Video loading failed: ${errorMessage}`)
                    }
                    
                    // Still mark as loaded to allow user to proceed (they can retry)
                    setReferenceVideoLoaded(true)
                  }}
                />
                
                {/* Reference Video Skeleton Overlay - Shows stickman on reference video */}
                {currentReferencePose && currentReferencePose.landmarks && currentReferencePose.landmarks.length > 0 && aiEnabled && feedbackInitialized && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      pointerEvents: 'none',
                      zIndex: 998, // High z-index to ensure overlay is on top of video
                      elevation: 998, // Android elevation
                    }}
                  >
                    <SkeletonOverlay
                      landmarks={currentReferencePose.landmarks}
                      width={(SCREEN_WIDTH - 24) / 2}
                      height={320}
                    />
                  </View>
                )}
              </View>
              
              {/* Divider */}
              <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.2)' }} />
              
              {/* Right: User Camera with Skeleton Overlay */}
              <View style={{ flex: 1, backgroundColor: 'black', borderRadius: 8, overflow: 'visible', position: 'relative' }}>
                {frontDevice && visionCameraPermission && cameraFormat ? (
                  <>
                    <Camera
                      key="side-by-side-camera"
                      style={{ width: '100%', height: '100%', position: 'relative', zIndex: 1 }}
                      device={frontDevice}
                      format={cameraFormat}
                      isActive={viewMode === 'side-by-side' && !isSwitchingViewMode && (recordingState === 'loading' || recordingState === 'preview' || recordingState === 'countdown' || recordingState === 'recording')}
                      ref={cameraRef}
                      video={true}
                      audio={false}
                      frameProcessor={Platform.OS !== 'web' && aiEnabled && feedbackInitialized ? frameProcessor : undefined}
                      onInitialized={() => {
                        // Only set ready if we're still in side-by-side mode and not switching
                        if (viewMode === 'side-by-side' && !isSwitchingViewMode) {
                          setCameraReady(true)
                          cameraReadyRef.current = true
                        }
                      }}
                      onError={(error) => {
                        console.error('❌ Camera error:', error)
                        Alert.alert('Camera Error', error.message)
                      }}
                    />
                    
                    {/* Skeleton Overlay - Shows stickman on detected pose (visible in preview and recording) */}
                    {currentPose && currentPose.landmarks && currentPose.landmarks.length > 0 && aiEnabled && feedbackInitialized && (() => {
                      // Log skeleton overlay rendering (only once per pose update)
                      const overlayKey = `${currentPose.landmarks.length}-${viewMode}`
                      if (!lastSkeletonLogRef.current || lastSkeletonLogRef.current !== overlayKey) {
                        lastSkeletonLogRef.current = overlayKey
                        const visibleCount = currentPose.landmarks.filter((kp: any) => kp && kp.visibility && kp.visibility > 0.3).length
                        console.log(`🦴 Skeleton Overlay Rendered: ${visibleCount} landmarks visible on user camera feed (Side-by-Side mode)`)
                      }
                      return (
                        <View
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            pointerEvents: 'none',
                            zIndex: 999, // Much higher z-index to ensure overlay is on top of camera
                            elevation: 999, // Android elevation
                          }}
                        >
                          <SkeletonOverlay
                            landmarks={currentPose.landmarks}
                            width={(SCREEN_WIDTH - 24) / 2}
                            height={320}
                            color={recordingState === 'recording' && onDeviceScore > 0 ? getColorFromScore(onDeviceScore) : undefined}
                          />
                        </View>
                      )
                    })()}
                    
                    {/* Visual indicator when trying to detect pose but none detected yet */}
                    {(!currentPose || !currentPose.landmarks || currentPose.landmarks.length === 0) && aiEnabled && feedbackInitialized && recordingState === 'preview' && (
                      <View
                        style={{
                          position: 'absolute',
                          top: '50%',
                          left: '50%',
                          transform: [{ translateX: -60 }, { translateY: -20 }],
                          backgroundColor: 'rgba(0, 0, 0, 0.7)',
                          paddingHorizontal: 16,
                          paddingVertical: 8,
                          borderRadius: 8,
                          zIndex: 10,
                        }}
                      >
                        <Text style={{ color: '#FFD700', fontSize: 14, fontWeight: '600', textAlign: 'center' }}>
                          Detecting pose...
                        </Text>
                      </View>
                    )}
                  </>
                ) : (
                  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator size="large" color="white" />
                    <Text style={{ color: 'white', marginTop: 16, fontSize: 14 }}>
                      Preparing camera...
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        )}
        
        {/* Picture-in-Picture Layout (Alternative) */}
        {viewMode === 'pip' && !isSwitchingViewMode && (
          <>
        {/* Reference Video Background */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
          <View style={{ flex: 1, position: 'relative' }}>
          <Video
            ref={referenceVideoRef}
            source={{ uri: videoUrl }}
            style={{ flex: 1 }}
            resizeMode="cover"
            paused={recordingState !== 'recording'}
            progressUpdateInterval={100}
            repeat={false}
            muted={false}
            volume={1.0}
            rate={practiceMode?.playbackSpeed || 1.0}
            ignoreSilentSwitch="ignore"
            playInBackground={false}
            playWhenInactive={false}
            onLoad={(data) => {
              setReferenceVideoLoaded(true)
              
              // Seek to correct position with retry mechanism
              if (referenceVideoRef.current) {
                const seekTime = practiceMode?.isActive 
                  ? practiceMode.segmentStart 
                  : (initialTimestamp || 0)
                
                // Attempt seek with longer delay for first load
                const attemptSeek = (attempt: number = 1) => {
                  if (referenceVideoRef.current) {
                    referenceVideoRef.current.seek(seekTime)
                    
                    // Use progressively longer delays to handle cold start
                    const delay = attempt === 1 ? 800 : 1500
                    
                    if (seekAttemptTimer.current) {
                      clearTimeout(seekAttemptTimer.current)
                    }
                    
                    seekAttemptTimer.current = setTimeout(() => {
                      setReferenceVideoSeeked(true)
                      seekAttemptTimer.current = null
                    }, delay)
                  }
                }
                
                attemptSeek(1)
              }
            }}
            onSeek={() => {
              // Confirm seek was successful
              setReferenceVideoSeeked(true)
              
              // Clear any pending seek timer since we got confirmation
              if (seekAttemptTimer.current) {
                clearTimeout(seekAttemptTimer.current)
                seekAttemptTimer.current = null
              }
            }}
            onProgress={(data) => {
                const currentTime = data.currentTime
                
              // Track reference video time for skeleton overlay
              setReferenceVideoTime(currentTime)
              
              // Find matching pose for current video time
              const matchedPose = findReferencePoseByTime(currentTime)
              if (matchedPose) {
                setCurrentReferencePose(matchedPose)
              } else {
                // If no pose found, clear current reference pose
                setCurrentReferencePose(null)
              }
              
              // Monitor reference video progress during recording
              if (recordingState === 'recording' && practiceMode?.isActive) {
                // Auto-stop when segment end is reached
                if (currentTime >= practiceMode.segmentEnd - 0.05) {
                  stopRecording()
                }
              }
            }}
            onEnd={() => {
              // Auto-stop recording when reference video ends (full video mode)
              if (recordingState === 'recording' && isRecordingActive) {
                stopRecording()
              }
            }}
                onError={(error: any) => {
                  console.error('❌ Reference video error:', error)
                  const errorCode = error?.error?.code || error?.code
                  const errorMessage = error?.error?.localizedDescription || error?.localizedDescription || error?.message || 'Unknown error'
                  
                  // Handle specific iOS error codes
                  if (errorCode === -12780 || errorMessage.includes('-12780')) {
                    setVideoError('Video codec not supported. Please try a different video format.')
                    console.warn('⚠️ Video codec error (-12780): The video format may not be compatible with this device.')
                  } else {
                    setVideoError(`Video loading failed: ${errorMessage}`)
                  }
                  
                  // Still mark as loaded to allow user to proceed (they can retry)
                  setReferenceVideoLoaded(true)
                }}
          />
          
          {/* Reference Video Skeleton Overlay - PIP Mode */}
          {currentReferencePose && currentReferencePose.landmarks && currentReferencePose.landmarks.length > 0 && aiEnabled && feedbackInitialized && (
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                pointerEvents: 'none',
                zIndex: 998, // High z-index to ensure overlay is on top of video
                elevation: 998, // Android elevation
              }}
            >
              <SkeletonOverlay
                landmarks={currentReferencePose.landmarks}
                width={SCREEN_WIDTH}
                height={SCREEN_HEIGHT}
              />
            </View>
          )}
          </View>
        </View>
        
        {/* PIP Camera (show during loading, preview, countdown and recording) */}
        {viewMode === 'pip' && !isSwitchingViewMode && (recordingState === 'loading' || recordingState === 'preview' || recordingState === 'countdown' || recordingState === 'recording') && frontDevice && visionCameraPermission && cameraFormat && (
          <View style={{
            position: 'absolute',
            top: 100,
            right: 20,
            width: 120,
            height: 160,
            borderRadius: 12,
            overflow: 'hidden',
            borderWidth: 2,
            borderColor: 'white',
            backgroundColor: 'black',
          }}>
                <Camera
              key="pip-camera"
              style={{ flex: 1 }}
              device={frontDevice}
              format={cameraFormat}
              isActive={viewMode === 'pip' && !isSwitchingViewMode && (recordingState === 'loading' || recordingState === 'preview' || recordingState === 'countdown' || recordingState === 'recording')}
              ref={cameraRef}
              video={true}
              audio={false}
                  frameProcessor={Platform.OS !== 'web' && aiEnabled && feedbackInitialized ? frameProcessor : undefined}
              onInitialized={() => {
                // Only set ready if we're still in PIP mode and not switching
                if (viewMode === 'pip' && !isSwitchingViewMode) {
                  setCameraReady(true)
                  cameraReadyRef.current = true
                }
              }}
              onError={(error) => {
                console.error('❌ Camera error:', error)
                Alert.alert('Camera Error', error.message)
              }}
                />
                
                {/* Skeleton Overlay - Shows stickman on detected pose (always visible when pose is detected) */}
                {currentPose && currentPose.landmarks && currentPose.landmarks.length > 0 && aiEnabled && feedbackInitialized && (() => {
                  // Log skeleton overlay rendering (only once per pose update)
                  const overlayKey = `${currentPose.landmarks.length}-${viewMode}`
                  if (!lastSkeletonLogRef.current || lastSkeletonLogRef.current !== overlayKey) {
                    lastSkeletonLogRef.current = overlayKey
                    const visibleCount = currentPose.landmarks.filter((kp: any) => kp && kp.visibility && kp.visibility > 0.3).length
                    console.log(`🦴 Skeleton Overlay Rendered: ${visibleCount} landmarks visible on user camera feed (PIP mode)`)
                  }
                  return (
                    <View
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        pointerEvents: 'none',
                        zIndex: 100, // Higher z-index to ensure overlay is on top of camera
                        elevation: 100, // Android elevation
                      }}
                    >
                      <SkeletonOverlay
                        landmarks={currentPose.landmarks}
                        width={120}
                        height={160}
                        color={recordingState === 'recording' && onDeviceScore > 0 ? getColorFromScore(onDeviceScore) : undefined}
                      />
                    </View>
                  )
                })()}
          </View>
            )}
          </>
        )}
        
        {/* Reverse PIP Layout - User Camera as Background, Reference Video as PIP */}
        {viewMode === 'pip-reverse' && !isSwitchingViewMode && (
          <>
            {/* User Camera Background (Full Screen) */}
            {frontDevice && visionCameraPermission && cameraFormat && !isSwitchingViewMode && (recordingState === 'loading' || recordingState === 'preview' || recordingState === 'countdown' || recordingState === 'recording') && (
              <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
                <Camera
                  key="pip-reverse-camera"
                  style={{ flex: 1 }}
                  device={frontDevice}
                  format={cameraFormat}
                  isActive={viewMode === 'pip-reverse' && !isSwitchingViewMode && (recordingState === 'loading' || recordingState === 'preview' || recordingState === 'countdown' || recordingState === 'recording')}
                  ref={cameraRef}
                  video={true}
                  audio={false}
                  frameProcessor={Platform.OS !== 'web' && aiEnabled && feedbackInitialized ? frameProcessor : undefined}
                  onInitialized={() => {
                    // Only set ready if we're still in reverse PIP mode and not switching
                    if (viewMode === 'pip-reverse' && !isSwitchingViewMode) {
                      setCameraReady(true)
                      cameraReadyRef.current = true
                    }
                  }}
                  onError={(error) => {
                    console.error('❌ Camera error:', error)
                    Alert.alert('Camera Error', error.message)
                  }}
                />
                
                {/* User Camera Skeleton Overlay - Full Screen */}
                {currentPose && currentPose.landmarks && currentPose.landmarks.length > 0 && aiEnabled && feedbackInitialized && (() => {
                  const overlayKey = `${currentPose.landmarks.length}-${viewMode}`
                  if (!lastSkeletonLogRef.current || lastSkeletonLogRef.current !== overlayKey) {
                    lastSkeletonLogRef.current = overlayKey
                    const visibleCount = currentPose.landmarks.filter((kp: any) => kp && kp.visibility && kp.visibility > 0.3).length
                    console.log(`🦴 Skeleton Overlay Rendered: ${visibleCount} landmarks visible on user camera feed (Reverse PIP mode)`)
                  }
                  return (
                    <View
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        pointerEvents: 'none',
                        zIndex: 998,
                        elevation: 998,
                      }}
                    >
                      <SkeletonOverlay
                        landmarks={currentPose.landmarks}
                        width={SCREEN_WIDTH}
                        height={SCREEN_HEIGHT}
                        color={recordingState === 'recording' && onDeviceScore > 0 ? getColorFromScore(onDeviceScore) : undefined}
                      />
                    </View>
                  )
                })()}
              </View>
            )}
            
            {/* Reference Video PIP (Small Overlay) */}
            <View style={{
              position: 'absolute',
              top: 100,
              right: 20,
              width: 120,
              height: 160,
              borderRadius: 12,
              overflow: 'hidden',
              borderWidth: 2,
              borderColor: 'white',
              backgroundColor: 'black',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.5,
              shadowRadius: 8,
              elevation: 8,
              zIndex: 999,
            }}>
              <Video
                ref={referenceVideoRef}
                source={{ uri: videoUrl }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
                paused={recordingState !== 'recording'}
                progressUpdateInterval={100}
                repeat={false}
                muted={false}
                volume={1.0}
                rate={practiceMode?.playbackSpeed || 1.0}
                ignoreSilentSwitch="ignore"
                playInBackground={false}
                playWhenInactive={false}
                onLoad={(data) => {
                  setReferenceVideoLoaded(true)
                  
                  // Seek to correct position with retry mechanism
                  if (referenceVideoRef.current) {
                    const seekTime = practiceMode?.isActive 
                      ? practiceMode.segmentStart 
                      : (initialTimestamp || 0)
                    
                    const attemptSeek = (attempt: number = 1) => {
                      if (referenceVideoRef.current) {
                        referenceVideoRef.current.seek(seekTime)
                        
                        const delay = attempt === 1 ? 800 : 1500
                        
                        if (seekAttemptTimer.current) {
                          clearTimeout(seekAttemptTimer.current)
                        }
                        
                        seekAttemptTimer.current = setTimeout(() => {
                          setReferenceVideoSeeked(true)
                          seekAttemptTimer.current = null
                        }, delay)
                      }
                    }
                    
                    attemptSeek(1)
                  }
                }}
                onSeek={() => {
                  setReferenceVideoSeeked(true)
                  
                  if (seekAttemptTimer.current) {
                    clearTimeout(seekAttemptTimer.current)
                    seekAttemptTimer.current = null
                  }
                }}
                onProgress={(data) => {
                  const currentTime = data.currentTime
                  
                  // Track reference video time for skeleton overlay
                  setReferenceVideoTime(currentTime)
                  
                  // Find matching pose for current video time
                  const matchedPose = findReferencePoseByTime(currentTime)
                  if (matchedPose) {
                    setCurrentReferencePose(matchedPose)
                  } else {
                    setCurrentReferencePose(null)
                  }
                  
                  // Monitor reference video progress during recording
                  if (recordingState === 'recording' && practiceMode?.isActive) {
                    if (currentTime >= practiceMode.segmentEnd - 0.05) {
                      stopRecording()
                    }
                  }
                }}
                onEnd={() => {
                  if (recordingState === 'recording' && isRecordingActive) {
                    stopRecording()
                  }
                }}
                onError={(error: any) => {
                  console.error('❌ Reference video error:', error)
                  const errorCode = error?.error?.code || error?.code
                  const errorMessage = error?.error?.localizedDescription || error?.localizedDescription || error?.message || 'Unknown error'
                  
                  if (errorCode === -12780 || errorMessage.includes('-12780')) {
                    setVideoError('Video codec not supported. Please try a different video format.')
                    console.warn('⚠️ Video codec error (-12780): The video format may not be compatible with this device.')
                  } else {
                    setVideoError(`Video loading failed: ${errorMessage}`)
                  }
                  
                  setReferenceVideoLoaded(true)
                }}
              />
              
              {/* Reference Video Skeleton Overlay - PIP Mode */}
              {currentReferencePose && currentReferencePose.landmarks && currentReferencePose.landmarks.length > 0 && aiEnabled && feedbackInitialized && (
                <View
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    pointerEvents: 'none',
                    zIndex: 1000,
                    elevation: 1000,
                  }}
                >
                  <SkeletonOverlay
                    landmarks={currentReferencePose.landmarks}
                    width={120}
                    height={160}
                  />
                </View>
              )}
            </View>
          </>
        )}
        
        {/* View Mode Switching Overlay - Shows brief loading when switching modes */}
        {isSwitchingViewMode && (
          <View style={{ 
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center', 
            alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.5)',
            zIndex: 9998,
            elevation: 9998,
          }}>
            <View style={{
              alignItems: 'center',
              gap: 12,
            }}>
              <ActivityIndicator size="large" color="white" />
              <Text style={{ 
                color: 'white', 
                fontSize: 14, 
                fontWeight: '600',
                textAlign: 'center',
              }}>
                Switching view mode...
              </Text>
            </View>
          </View>
        )}
        
        {/* Loading Overlay - Simplified with video loader */}
        {recordingState === 'loading' && (
          <View style={{ 
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center', 
            alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.7)',
            zIndex: 9999, // Highest z-index to ensure it's above everything
            elevation: 9999, // Android elevation
          }}>
            <View style={{
              alignItems: 'center',
              gap: 16,
              zIndex: 9999,
              elevation: 9999,
            }}>
              {/* Video Loader */}
              <Video
                source={require('../../assets/onboarding/updateloader.mp4')}
                style={{ 
                  width: 80, 
                  height: 80,
                  zIndex: 9999,
                  elevation: 9999,
                }}
                resizeMode="contain"
                repeat={true}
                muted={true}
                paused={false}
              />
              {/* Single line text */}
              <Text style={{ 
                color: 'white', 
                fontSize: 16, 
                fontWeight: '600',
                textAlign: 'center',
                zIndex: 9999,
              }}>
                Setting up for Practice
              </Text>
            </View>
          </View>
        )}
        
        {/* Legacy loading content removed - keeping for reference */}
        {false && recordingState === 'loading' && (
            <View style={{
              backgroundColor: 'rgba(0,0,0,0.9)',
              paddingHorizontal: 32,
              paddingVertical: 24,
              borderRadius: 16,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.2)',
              maxWidth: SCREEN_WIDTH - 80,
            }}>
              {!loadingTimeout ? (
                <>
                  <ActivityIndicator size="large" color="white" />
                  <Text style={{ color: 'white', fontSize: 18, fontWeight: '600', marginTop: 16, marginBottom: 8 }}>
                    Preparing...
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, textAlign: 'center' }}>
                    {loadingStatus}
                  </Text>
                  
                  {/* Progress indicators */}
                  <View style={{ marginTop: 16, width: '100%', gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialIcons 
                        name={cameraReady ? "check-circle" : "radio-button-unchecked"} 
                        size={20} 
                        color={cameraReady ? "#4CAF50" : "rgba(255,255,255,0.3)"} 
                      />
                      <Text style={{ color: cameraReady ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.5)", fontSize: 12 }}>
                        Camera
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialIcons 
                        name={referenceVideoLoaded ? "check-circle" : "radio-button-unchecked"} 
                        size={20} 
                        color={referenceVideoLoaded ? "#4CAF50" : "rgba(255,255,255,0.3)"} 
                      />
                      <Text style={{ color: referenceVideoLoaded ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.5)", fontSize: 12 }}>
                        Video loaded
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialIcons 
                        name={referenceVideoSeeked ? "check-circle" : "radio-button-unchecked"} 
                        size={20} 
                        color={referenceVideoSeeked ? "#4CAF50" : "rgba(255,255,255,0.3)"} 
                      />
                      <Text style={{ color: referenceVideoSeeked ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.5)", fontSize: 12 }}>
                        Video ready
                      </Text>
                    </View>
                {aiEnabled && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                    <MaterialIcons 
                      name={feedbackInitialized ? "check-circle" : extractingPoses ? "sync" : "radio-button-unchecked"} 
                      size={20} 
                      color={feedbackInitialized ? "#4CAF50" : extractingPoses ? "#FFD700" : "rgba(255,255,255,0.3)"} 
                    />
                    <Text style={{ 
                      color: feedbackInitialized ? "rgba(255,255,255,0.9)" : extractingPoses ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.5)", 
                      fontSize: 12 
                    }}>
                      {feedbackInitialized ? 'AI Ready' : extractingPoses ? `AI Initializing... ${Math.round(extractionProgress)}%` : 'AI Initializing...'}
                    </Text>
                  </View>
                )}
                  </View>
                </>
              ) : (
                <>
                  <MaterialIcons name="error-outline" size={48} color="#FF9800" />
                  <Text style={{ color: 'white', fontSize: 18, fontWeight: '600', marginTop: 16, marginBottom: 8 }}>
                    Taking longer than usual
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, textAlign: 'center', marginBottom: 16 }}>
                    The camera or video is taking longer to load. You can try again or go back.
                  </Text>
                  
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <TouchableOpacity
                      onPress={async () => {
                        // Close and reopen the overlay (simulates going back and coming again)
                        await cleanup()
                        onClose()
                      }}
                      style={{
                        backgroundColor: theme.colors.tint,
                        paddingHorizontal: 24,
                        paddingVertical: 12,
                        borderRadius: 8,
                      }}
                    >
                      <Text style={{ color: 'white', fontSize: 14, fontWeight: '600' }}>
                        Try Again
                      </Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      onPress={onClose}
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.1)',
                        paddingHorizontal: 24,
                        paddingVertical: 12,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.3)',
                      }}
                    >
                      <Text style={{ color: 'white', fontSize: 14, fontWeight: '600' }}>
                        Go Back
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
        )}
        
        {/* Video Error Banner */}
        {videoError && (
          <View style={{
            position: 'absolute',
            top: 100,
            left: 20,
            right: 20,
            backgroundColor: 'rgba(255, 152, 0, 0.95)',
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderRadius: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            zIndex: 1000,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 8,
          }}>
            <MaterialIcons name="error-outline" size={24} color="#000" />
            <View style={{ flex: 1 }}>
              <Text style={{ 
                color: '#000', 
                fontSize: 14, 
                fontWeight: '700',
                marginBottom: 4,
              }}>
                Video Loading Error
              </Text>
              <Text style={{ 
                  color: 'rgba(0,0,0,0.8)', 
                  fontSize: 12,
                }}>
                  {videoError}
                </Text>
            </View>
            <TouchableOpacity
              onPress={() => setVideoError(null)}
              style={{
                padding: 4,
              }}
            >
              <MaterialIcons name="close" size={20} color="#000" />
            </TouchableOpacity>
          </View>
        )}
        
        {/* Camera Detection Widget - Compact version above Start Recording */}
        {/* Moved to be shown above Start Recording button in preview state */}
        
        {/* Preview Overlay - Shows detection, practice settings, and "Start Recording" button */}
        {recordingState === 'preview' && (
          <View style={{ 
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20,
          }}>
            {/* Bottom: Detection, Practice Settings, and Start Button */}
            <View style={{ position: 'absolute', bottom: 40, alignItems: 'center', gap: 12 }}>
              {/* Compact Detection Widget */}
              {aiEnabled && feedbackInitialized && (
                <View style={{
                  backgroundColor: skeletonDetected ? 'rgba(16, 185, 129, 0.9)' : detectionQuality > 0 ? 'rgba(255, 193, 7, 0.9)' : 'rgba(239, 68, 68, 0.9)',
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 20,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  minWidth: 120,
                  justifyContent: 'center',
                }}>
                  {skeletonDetected ? (
                    <MaterialIcons name="check-circle" size={16} color="#FFFFFF" />
                  ) : (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  )}
              <Text style={{
                    color: '#FFFFFF', 
                    fontSize: 12, 
                    fontWeight: '600',
                  }}>
                    {skeletonDetected ? `${Math.round(detectionQuality)}%` : `${Math.round(detectionQuality)}%`}
              </Text>
                </View>
              )}
              
              {/* Compact Practice Settings Chips */}
              {practiceMode?.isActive && (
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <View style={{
                    backgroundColor: 'rgba(0,0,0,0.7)',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.2)',
                }}>
                    <Text style={{ color: 'white', fontSize: 11, fontWeight: '600' }}>
                      {practiceMode.playbackSpeed}x
                  </Text>
                  </View>
                  <View style={{
                    backgroundColor: 'rgba(0,0,0,0.7)',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.2)',
                  }}>
                    <Text style={{ color: 'white', fontSize: 11, fontWeight: '600' }}>
                      {Math.floor(practiceMode.segmentStart)}s-{Math.floor(practiceMode.segmentEnd)}s
                  </Text>
                </View>
            </View>
              )}
            
              {/* Start Recording Button */}
              <TouchableOpacity
                onPress={() => {
                  if (skeletonDetected || !aiEnabled || !feedbackInitialized) {
                  startCountdown()
                  setRecordingState('countdown')
                  }
                }}
                disabled={aiEnabled && feedbackInitialized && !skeletonDetected}
                style={{
                  paddingHorizontal: 48,
                  paddingVertical: 20,
                  borderRadius: 32,
                  backgroundColor: (aiEnabled && feedbackInitialized && !skeletonDetected) 
                    ? 'rgba(255,255,255,0.3)' 
                    : theme.colors.tint,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  elevation: 8,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                  opacity: (aiEnabled && feedbackInitialized && !skeletonDetected) ? 0.6 : 1,
                }}
              >
                {aiEnabled && feedbackInitialized && !skeletonDetected ? (
                  <ActivityIndicator size="small" color="rgba(255,255,255,0.5)" />
                ) : (
                  <MaterialIcons 
                    name="fiber-manual-record" 
                    size={28} 
                    color="white"
                  />
                )}
                <Text style={{ 
                  color: (aiEnabled && feedbackInitialized && !skeletonDetected) 
                    ? 'rgba(255,255,255,0.5)' 
                    : 'white', 
                  fontSize: 20, 
                  fontWeight: 'bold' 
                }}>
                  {aiEnabled && feedbackInitialized && !skeletonDetected ? 'Detecting You...' : 'Start Recording'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        
        {/* Countdown Overlay */}
        {recordingState === 'countdown' && (
          <View style={{ 
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center', 
            alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.3)',
            zIndex: 10000, // Highest z-index to ensure it's above everything
            elevation: 10000, // Android elevation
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
            
            {/* Practice Mode Info */}
            {practiceMode?.isActive && (
              <View style={{
                backgroundColor: 'rgba(0,0,0,0.8)',
                paddingHorizontal: 20,
                paddingVertical: 12,
                borderRadius: 16,
                marginTop: 24,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.2)',
              }}>
                <Text style={{ color: 'white', fontSize: 14, fontWeight: '600', textAlign: 'center', marginBottom: 4 }}>
                  Practice Mode
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, textAlign: 'center' }}>
                  Speed: {practiceMode.playbackSpeed}x
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, textAlign: 'center' }}>
                  Segment: {Math.floor(practiceMode.segmentStart)}s - {Math.floor(practiceMode.segmentEnd)}s
                </Text>
              </View>
            )}
          </View>
        )}
        
        {/* Recording Indicator */}
        {recordingState === 'recording' && (
          <View style={{
            position: 'absolute',
            top: 110,
            left: 20,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.8)',
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 20,
          }}>
            <View style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: isRecordingActive ? 'red' : 'orange',
              marginRight: 8,
            }} />
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>
              REC {Math.floor(recordingTime / 60)}:{(recordingTime % 60).toFixed(0).padStart(2, '0')}
            </Text>
          </View>
        )}
        
        {/* AI Live Score Overlay (Bottom Right) - Show only during recording */}
        {recordingState === 'recording' && aiEnabled && feedbackInitialized && (
          <View style={{
            position: 'absolute',
            bottom: 180,
            right: 20,
            backgroundColor: 'rgba(0,0,0,0.85)',
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderRadius: 16,
            borderWidth: 2,
            borderColor: onDeviceScore > 70 ? '#10B981' : onDeviceScore > 40 ? '#F59E0B' : '#EF4444',
            minWidth: 100,
            alignItems: 'center',
            zIndex: 10000, // Highest z-index to ensure it's above everything
            elevation: 10000, // Android elevation
          }}>
            <Text style={{ 
              color: 'rgba(255,255,255,0.7)', 
              fontSize: 11, 
              fontWeight: '600',
              marginBottom: 4,
              textTransform: 'uppercase',
              letterSpacing: 0.5,
            }}>
              AI Score
            </Text>
            <Text style={{ 
              color: 'white', 
              fontSize: 32, 
              fontWeight: 'bold',
              textShadowColor: 'rgba(0,0,0,0.8)',
              textShadowOffset: { width: 0, height: 2 },
              textShadowRadius: 4,
            }}>
              {Math.round(onDeviceScore)}
            </Text>
            {onDeviceFeedback && (
              <Text style={{ 
                color: 'rgba(255,255,255,0.6)', 
                fontSize: 10, 
                marginTop: 4,
              }}>
                {onDeviceFeedback.frameCount} frames
              </Text>
            )}
          </View>
        )}

        {/* "Great!" Feedback Animation */}
        {recordingState === 'recording' && showGreatFeedback && (
          <Animated.View
            style={{
              position: 'absolute',
              top: '40%',
              left: 0,
              right: 0,
              alignItems: 'center',
              transform: [{
                scale: greatFeedbackAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.8, 1.2],
                }),
              }, {
                translateY: greatFeedbackAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 0],
                }),
              }],
              opacity: greatFeedbackAnim,
            }}
          >
            <Text style={{
              color: '#FFD700',
              fontSize: 64,
              fontWeight: 'bold',
              textShadowColor: 'rgba(0,0,0,0.8)',
              textShadowOffset: { width: 0, height: 4 },
              textShadowRadius: 8,
              textTransform: 'uppercase',
              letterSpacing: 4,
            }}>
              Great!
            </Text>
          </Animated.View>
        )}
        
        {/* Practice Mode Indicator with Progress */}
        {recordingState === 'recording' && practiceMode?.isActive && (
          <View style={{
            position: 'absolute',
            top: 250,
            right: 20,
            backgroundColor: 'rgba(0,0,0,0.8)',
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.2)',
          }}>
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12, marginBottom: 4 }}>
              PRACTICE {practiceMode.playbackSpeed}x
            </Text>
            {(() => {
              const segmentDuration = practiceMode.segmentEnd - practiceMode.segmentStart
              const adjustedDuration = segmentDuration / (practiceMode.playbackSpeed || 1.0)
              const progressPercent = Math.min((recordingTime / adjustedDuration) * 100, 100)
              
              return (
                <View style={{
                  width: 100,
                  height: 3,
                  backgroundColor: 'rgba(255,255,255,0.3)',
                  borderRadius: 2,
                  overflow: 'hidden',
                }}>
                  <View style={{
                    height: '100%',
                    width: `${progressPercent}%`,
                    backgroundColor: theme.colors.tint,
                  }} />
                </View>
              )
            })()}
          </View>
        )}
        
        {/* Stop Button */}
        {recordingState === 'recording' && (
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
        )}
        
        {/* Review Screen with Bottom Drawer */}
        {recordingState === 'review' && recordedVideo && (
          <ReviewDrawer
            videoUrl={videoUrl}
            recordedVideoUri={recordedVideo.uri}
            recordedDuration={recordedVideo.duration}
            practiceMode={practiceMode}
            aiScoreHistory={scoreHistoryRef.current}
            aiAverageScore={scoreHistoryRef.current.length > 0 
              ? scoreHistoryRef.current.reduce((a, b) => a + b, 0) / scoreHistoryRef.current.length 
              : 0}
            aiEnabled={aiEnabled && feedbackInitialized}
            onClose={() => {
              // Videos are paused in ReviewDrawer before calling onClose
              // Delete video when closing from review
              deleteRecordedVideo().then(() => {
                onClose()
              })
            }}
            onRetake={handleRetake}
            onSave={handleSave}
            theme={theme}
          />
        )}
        
        {/* Close Button (during all states except review) */}
        {(recordingState === 'loading' || recordingState === 'preview' || recordingState === 'countdown' || recordingState === 'recording') && (
          <TouchableOpacity
            onPress={async () => {
              if (isRecordingActive) {
                await stopRecording()
              }
              
              // Delete any recorded video
              await deleteRecordedVideo()
              
              onClose()
            }}
            style={{
              position: 'absolute',
              top: 60,
              left: 20,
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: 'rgba(0,0,0,0.6)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="close" size={24} color="white" />
          </TouchableOpacity>
        )}
        
        {/* View Mode Dropdown Button */}
        {(recordingState === 'loading' || recordingState === 'preview' || recordingState === 'countdown' || recordingState === 'recording') && frontDevice && visionCameraPermission && cameraFormat && (
          <>
            <TouchableOpacity
              onPress={() => setShowViewModeDropdown(!showViewModeDropdown)}
              style={{
                position: 'absolute',
                top: 60,
                right: 20,
                minWidth: 140,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 20,
                backgroundColor: 'rgba(0,0,0,0.7)',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 6,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.2)',
                zIndex: 10002,
              }}
            >
              <MaterialIcons 
                name={
                  viewMode === 'side-by-side' 
                    ? 'view-column' 
                    : viewMode === 'pip' 
                    ? 'picture-in-picture' 
                    : 'flip-camera-ios'
                } 
                size={18} 
                color="white" 
              />
              <Text style={{ color: 'white', fontSize: 12, fontWeight: '600' }}>
                {viewMode === 'side-by-side' 
                  ? 'Side-by-Side' 
                  : viewMode === 'pip' 
                  ? 'PIP' 
                  : 'Reverse PIP'}
              </Text>
              <MaterialIcons 
                name={showViewModeDropdown ? 'keyboard-arrow-up' : 'keyboard-arrow-down'} 
                size={18} 
                color="white" 
              />
            </TouchableOpacity>
            
            {/* View Mode Dropdown Menu */}
            {showViewModeDropdown && (
              <View
                style={{
                  position: 'absolute',
                  top: 108,
                  right: 20,
                  minWidth: 180,
                  backgroundColor: 'rgba(0,0,0,0.95)',
                  borderRadius: 12,
                  paddingVertical: 8,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.2)',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                  elevation: 8,
                  zIndex: 10003,
                }}
              >
                <TouchableOpacity
                  onPress={() => {
                    if (viewMode !== 'side-by-side' && !isSwitchingViewMode) {
                      setShowViewModeDropdown(false)
                      // Small delay before switching to close dropdown first
                      setTimeout(() => {
                        setViewMode('side-by-side')
                      }, 50)
                    }
                  }}
                  disabled={isSwitchingViewMode}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                    backgroundColor: viewMode === 'side-by-side' ? 'rgba(255,255,255,0.1)' : 'transparent',
                    opacity: isSwitchingViewMode ? 0.5 : 1,
                  }}
                >
                  <MaterialIcons 
                    name="view-column" 
                    size={20} 
                    color={viewMode === 'side-by-side' ? theme.colors.tint : 'rgba(255,255,255,0.7)'} 
                  />
                  <Text style={{ 
                    color: viewMode === 'side-by-side' ? 'white' : 'rgba(255,255,255,0.7)', 
                    fontSize: 14, 
                    fontWeight: viewMode === 'side-by-side' ? '600' : '400',
                    marginLeft: 12,
                  }}>
                    Side-by-Side
                  </Text>
                  {viewMode === 'side-by-side' && (
                    <MaterialIcons 
                      name="check" 
                      size={20} 
                      color={theme.colors.tint} 
                      style={{ marginLeft: 'auto' }}
                    />
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity
                  onPress={() => {
                    if (viewMode !== 'pip' && !isSwitchingViewMode) {
                      setShowViewModeDropdown(false)
                      // Small delay before switching to close dropdown first
                      setTimeout(() => {
                        setViewMode('pip')
                      }, 50)
                    }
                  }}
                  disabled={isSwitchingViewMode}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                    backgroundColor: viewMode === 'pip' ? 'rgba(255,255,255,0.1)' : 'transparent',
                    opacity: isSwitchingViewMode ? 0.5 : 1,
                  }}
                >
                  <MaterialIcons 
                    name="picture-in-picture" 
                    size={20} 
                    color={viewMode === 'pip' ? theme.colors.tint : 'rgba(255,255,255,0.7)'} 
                  />
                  <Text style={{ 
                    color: viewMode === 'pip' ? 'white' : 'rgba(255,255,255,0.7)', 
                    fontSize: 14, 
                    fontWeight: viewMode === 'pip' ? '600' : '400',
                    marginLeft: 12,
                  }}>
                    Picture-in-Picture
                  </Text>
                  {viewMode === 'pip' && (
                    <MaterialIcons 
                      name="check" 
                      size={20} 
                      color={theme.colors.tint} 
                      style={{ marginLeft: 'auto' }}
                    />
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity
                  onPress={() => {
                    if (viewMode !== 'pip-reverse' && !isSwitchingViewMode) {
                      setShowViewModeDropdown(false)
                      // Small delay before switching to close dropdown first
                      setTimeout(() => {
                        setViewMode('pip-reverse')
                      }, 50)
                    }
                  }}
                  disabled={isSwitchingViewMode}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                    backgroundColor: viewMode === 'pip-reverse' ? 'rgba(255,255,255,0.1)' : 'transparent',
                    opacity: isSwitchingViewMode ? 0.5 : 1,
                  }}
                >
                  <MaterialIcons 
                    name="flip-camera-ios" 
                    size={20} 
                    color={viewMode === 'pip-reverse' ? theme.colors.tint : 'rgba(255,255,255,0.7)'} 
                  />
                  <Text style={{ 
                    color: viewMode === 'pip-reverse' ? 'white' : 'rgba(255,255,255,0.7)', 
                    fontSize: 14, 
                    fontWeight: viewMode === 'pip-reverse' ? '600' : '400',
                    marginLeft: 12,
                  }}>
                    Reverse PIP
                  </Text>
                  {viewMode === 'pip-reverse' && (
                    <MaterialIcons 
                      name="check" 
                      size={20} 
                      color={theme.colors.tint} 
                      style={{ marginLeft: 'auto' }}
                    />
                  )}
                </TouchableOpacity>
              </View>
            )}
            
            {/* Backdrop to close dropdown when tapping outside */}
            {showViewModeDropdown && (
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => setShowViewModeDropdown(false)}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 10001,
                }}
              />
            )}
          </>
        )}
        
        {/* Step Back Toast - Shows when skeleton detection is poor */}
        {showStepBackToast && recordingState === 'recording' && (
          <Animated.View
            style={{
              position: 'absolute',
              top: viewMode === 'side-by-side' ? '50%' : viewMode === 'pip-reverse' ? 250 : 120,
              left: viewMode === 'side-by-side' ? SCREEN_WIDTH / 2 + 20 : '50%',
              right: viewMode === 'side-by-side' ? 20 : undefined,
              transform: [{ translateX: viewMode === 'side-by-side' ? 0 : -SCREEN_WIDTH / 4 }],
              backgroundColor: 'rgba(255, 193, 7, 0.95)',
              paddingHorizontal: 20,
              paddingVertical: 16,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 8,
              zIndex: 1000,
            }}
          >
            <MaterialIcons name="directions-walk" size={24} color="#000" style={{ marginBottom: 8 }} />
            <Text style={{ 
              color: '#000', 
              fontSize: 14, 
              fontWeight: '700',
              textAlign: 'center',
            }}>
              Step back for better detection
            </Text>
            <Text style={{ 
              color: 'rgba(0,0,0,0.7)', 
              fontSize: 12, 
              marginTop: 4,
              textAlign: 'center',
            }}>
              Make sure your full body is visible
            </Text>
          </Animated.View>
        )}
      </View>
    </Modal>
  )
}

// Skeleton Overlay Component - Draws stickman skeleton on PIP camera
function SkeletonOverlay({
  landmarks,
  width,
  height,
  color,
}: {
  landmarks: any[]
  width: number
  height: number
  color?: string // Optional color prop - defaults to green if not provided
}) {
  const skeletonColor = color || '#00FF00' // Default green if no color provided
  // Skeleton connections (MediaPipe Pose 33-keypoint format)
  // Using index pairs for connections
  const connections = [
    // Upper body
    [11, 12], // shoulders
    [11, 13], // left shoulder to elbow
    [13, 15], // left elbow to wrist
    [12, 14], // right shoulder to elbow
    [14, 16], // right elbow to wrist
    
    // Torso
    [11, 23], // left shoulder to hip
    [12, 24], // right shoulder to hip
    [23, 24], // hips
    
    // Lower body
    [23, 25], // left hip to knee
    [25, 27], // left knee to ankle
    [24, 26], // right hip to knee
    [26, 28], // right knee to ankle
    
    // Additional connections for better visibility
    [0, 11], // nose to left shoulder (neck)
    [0, 12], // nose to right shoulder (neck)
  ]

  // Check if we have enough visible landmarks (lower threshold for preview visibility)
  const visibleLandmarks = landmarks.slice(0, 33).filter(
    (kp) => kp && kp.visibility && kp.visibility > 0.25 // Lower threshold (0.25 instead of 0.3)
  )

  // Show skeleton even with fewer landmarks (3 minimum) for better user feedback
  if (visibleLandmarks.length < 3) {
    return null // Not enough visible points
  }

  return (
    <View style={{ 
      width, 
      height, 
      position: 'relative', 
      overflow: 'visible',
      zIndex: 100,
      elevation: 100,
    }}>
      {/* Draw skeleton lines (bones) */}
      {connections.map(([startIdx, endIdx], idx) => {
        const start = landmarks[startIdx]
        const end = landmarks[endIdx]

        // Lower visibility threshold for better skeleton display
        if (
          !start || !end ||
          (start.visibility && start.visibility < 0.25) ||
          (end.visibility && end.visibility < 0.25)
        ) {
          return null
        }

        // Convert normalized coordinates (0-1) to pixel coordinates
        const startX = start.x * width
        const startY = start.y * height
        const endX = end.x * width
        const endY = end.y * height

        // Calculate line properties
        const dx = endX - startX
        const dy = endY - startY
        const length = Math.sqrt(dx * dx + dy * dy)
        const angle = Math.atan2(dy, dx) * (180 / Math.PI)

        if (length < 2) return null // Skip very short lines

        return (
          <View
            key={`bone-${idx}`}
            style={{
              position: 'absolute',
              left: startX,
              top: startY,
              width: length,
              height: 3, // Thicker lines for better visibility
              backgroundColor: skeletonColor,
              borderRadius: 1.5,
              opacity: 0.95, // More visible
              shadowColor: skeletonColor,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 1,
              shadowRadius: 6,
              elevation: 6, // Android shadow
              transform: [{ rotate: `${angle}deg` }],
              transformOrigin: '0 0',
            }}
          />
        )
      })}

      {/* Draw keypoints (joints) as dots */}
      {landmarks.slice(0, 33).map((kp, idx) => {
        // Lower visibility threshold for better skeleton display
        if (!kp || (kp.visibility && kp.visibility < 0.25)) return null

        const x = kp.x * width
        const y = kp.y * height

        // Highlight important joints (shoulders, elbows, wrists, hips, knees, ankles)
        const isImportantJoint = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].includes(idx)
        const size = isImportantJoint ? 4 : 2
        // Use same color for all joints (less important joints will have lower opacity from visibility)
        const jointColor = skeletonColor

        return (
          <View
            key={`joint-${idx}`}
            style={{
              position: 'absolute',
              left: x - size / 2,
              top: y - size / 2,
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: jointColor,
              borderWidth: 1,
              borderColor: '#FFFFFF',
              opacity: Math.min(1, (kp.visibility || 0.7) * 1.2),
            }}
          />
        )
      })}
    </View>
  )
}

// Review Drawer Component - Shows reference and recorded video side by side
function ReviewDrawer({
  videoUrl,
  recordedVideoUri,
  recordedDuration,
  practiceMode,
  aiScoreHistory,
  aiAverageScore,
  aiEnabled,
  onClose,
  onRetake,
  onSave,
  theme
}: {
  videoUrl: string
  recordedVideoUri: string
  recordedDuration: number
  practiceMode?: any
  aiScoreHistory?: number[]
  aiAverageScore?: number
  aiEnabled?: boolean
  onClose: () => void
  onRetake: () => void
  onSave: () => void
  theme: any
}) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPaused, setIsPaused] = useState(true)
  const [referenceLoaded, setReferenceLoaded] = useState(false)
  const [recordedLoaded, setRecordedLoaded] = useState(false)
  const referenceVideoRef = useRef<any>(null)
  const recordedVideoRef = useRef<any>(null)
  
  // Video progress tracking
  const [currentTime, setCurrentTime] = useState(0)
  const [isSeeking, setIsSeeking] = useState(false)
  
  // Seek synchronization states
  const [referenceVideoSeeked, setReferenceVideoSeeked] = useState(false)
  const [recordedVideoSeeked, setRecordedVideoSeeked] = useState(false)
  const seekTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  // Track playback for timing
  const playbackStartTimeRef = useRef<number>(0)
  const playbackStartVideoPositionRef = useRef<number>(0)
  
  // Scoring states
  const [isScoring, setIsScoring] = useState(false)
  const [scoringProgress, setScoringProgress] = useState(0)
  const [scoringStep, setScoringStep] = useState('')
  const [score, setScore] = useState<any>(null)
  const [scoringError, setScoringError] = useState<string | null>(null)
  const [frameScores, setFrameScores] = useState<number[]>([]) // NEW: Store frame scores for visualization
  
  // Export states
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)
  const [exportStep, setExportStep] = useState('')
  const [exportError, setExportError] = useState<string | null>(null)
  const [stitchedVideoUrl, setStitchedVideoUrl] = useState<string | null>(null)
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [showExportOptions, setShowExportOptions] = useState(false)

  // Utility function for time formatting
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    const milliseconds = Math.floor((seconds % 1) * 1000)
    
    if (mins === 0) {
      return `${secs}.${milliseconds.toString().padStart(3, '0')}s`
    }
    
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Seek handlers for slider
  const onSeek = (value: number) => {
    if (!isSeeking) {
      setIsSeeking(true)
    }
    setCurrentTime(value)
  }

  const onSeekStart = () => {
    setIsSeeking(true)
    setIsPaused(true) // Pause when seeking starts
  }

  const onSeekComplete = (value: number) => {
    setIsSeeking(false)
    
    // Reset seek states so progress updates will work
    setReferenceVideoSeeked(false)
    setRecordedVideoSeeked(false)
    
    // Clear any existing seek timeout
    if (seekTimeoutRef.current) {
      clearTimeout(seekTimeoutRef.current)
      seekTimeoutRef.current = null
    }
    
    // Calculate seek positions
    let referenceSeekTime: number
    if (practiceMode?.isActive) {
      // For practice mode, seek reference video to segment start + offset
      const segmentStart = practiceMode.segmentStart
      referenceSeekTime = segmentStart + value
    } else {
      // For full video mode, seek reference video to the value
      referenceSeekTime = value
    }
    
    // Seek both videos
    if (referenceVideoRef.current) {
      referenceVideoRef.current.seek(referenceSeekTime)
    }
    if (recordedVideoRef.current) {
      recordedVideoRef.current.seek(value)
    }
    
    setCurrentTime(value)
    
    // Update playback start time for progress tracking
    playbackStartTimeRef.current = Date.now()
    playbackStartVideoPositionRef.current = referenceSeekTime
    
    // Set a short timeout to allow seek states to update before resuming playback
    // This prevents the progress glitch
    seekTimeoutRef.current = setTimeout(() => {
      seekTimeoutRef.current = null
    }, 100)
  }

  // Play both videos synchronously with proper seek coordination
  const handlePlayPause = useCallback(() => {
    if (isPaused) {
      // Ensure both videos are loaded before seeking
      if (!referenceLoaded || !recordedLoaded) {
        return
      }
      
      // Reset seek states
      setReferenceVideoSeeked(false)
      setRecordedVideoSeeked(false)
      
      // Clear any existing timeout
      if (seekTimeoutRef.current) {
        clearTimeout(seekTimeoutRef.current)
        seekTimeoutRef.current = null
      }
      
      // Calculate seek positions
      let referenceSeekTime: number
      if (practiceMode?.isActive) {
        referenceSeekTime = practiceMode.segmentStart + currentTime
      } else {
        referenceSeekTime = currentTime
      }
      const recordedSeekTime = currentTime
      
      // Record playback start time and position for tracking
      playbackStartTimeRef.current = Date.now()
      playbackStartVideoPositionRef.current = referenceSeekTime
      
      // Perform seeks on both videos
      if (referenceVideoRef.current) {
        referenceVideoRef.current.seek(referenceSeekTime)
      }
      if (recordedVideoRef.current) {
        recordedVideoRef.current.seek(recordedSeekTime)
      }
      
      // Set a timeout to start playback even if onSeek callbacks don't fire
      // This prevents the videos from getting stuck in a paused state
      seekTimeoutRef.current = setTimeout(() => {
        setIsPaused(false)
        setIsPlaying(true)
        seekTimeoutRef.current = null
      }, 300) // 300ms timeout for seeks to complete
      
    } else {
      setIsPaused(true)
      setIsPlaying(false)
    }
  }, [isPaused, practiceMode, referenceLoaded, recordedLoaded, recordedDuration, currentTime, referenceVideoSeeked, recordedVideoSeeked])

  // Effect: Start playback when both videos finish seeking
  useEffect(() => {
    if (referenceVideoSeeked && recordedVideoSeeked && seekTimeoutRef.current) {
      clearTimeout(seekTimeoutRef.current)
      seekTimeoutRef.current = null
      setIsPaused(false)
      setIsPlaying(true)
    }
  }, [referenceVideoSeeked, recordedVideoSeeked])

  // Reset to beginning
  const handleRestart = useCallback(() => {
    // Reset current time to 0
    setCurrentTime(0)
    
    // Reset seek states for synchronized restart
    setReferenceVideoSeeked(false)
    setRecordedVideoSeeked(false)
    
    // Clear any existing seek timeout
    if (seekTimeoutRef.current) {
      clearTimeout(seekTimeoutRef.current)
      seekTimeoutRef.current = null
    }
    
    const referenceSeekTime = practiceMode?.segmentStart || 0
    
    if (referenceVideoRef.current) {
      referenceVideoRef.current.seek(referenceSeekTime)
      
      // Record playback start time and position
      playbackStartTimeRef.current = Date.now()
      playbackStartVideoPositionRef.current = referenceSeekTime
    }
    if (recordedVideoRef.current) {
      recordedVideoRef.current.seek(0)
    }
    
    // Set timeout to start playback after seeks complete
    seekTimeoutRef.current = setTimeout(() => {
      setIsPaused(false)
      setIsPlaying(true)
      seekTimeoutRef.current = null
    }, 300)
  }, [practiceMode])
  
  // Auto-restart when segment ends (practice mode)
  const handleReferenceProgress = useCallback((data: any) => {
    if (practiceMode?.isActive && !isPaused) {
      // Calculate elapsed real-time playback duration
      const elapsedRealTime = (Date.now() - playbackStartTimeRef.current) / 1000
      
      // The video should play for recordedDuration seconds (which is already adjusted for speed)
      // Stop with small tolerance (0.1s after expected end to account for playback delay)
      if (elapsedRealTime >= recordedDuration + 0.1) {
        // Reset current time to 0 for clean replay
        setCurrentTime(0)
        
        // Reset seek states for synchronized restart
        setReferenceVideoSeeked(false)
        setRecordedVideoSeeked(false)
        
        // Clear any existing seek timeout
        if (seekTimeoutRef.current) {
          clearTimeout(seekTimeoutRef.current)
          seekTimeoutRef.current = null
        }
        
        // Seek both videos back to start positions
        if (referenceVideoRef.current) {
          referenceVideoRef.current.seek(practiceMode.segmentStart)
        }
        if (recordedVideoRef.current) {
          recordedVideoRef.current.seek(0)
        }
        
        // Record new playback start time for progress tracking
        playbackStartTimeRef.current = Date.now()
        playbackStartVideoPositionRef.current = practiceMode.segmentStart
        
        // Set timeout to resume playback after seeks complete
        seekTimeoutRef.current = setTimeout(() => {
          setIsPaused(false)
          setIsPlaying(true)
          seekTimeoutRef.current = null
        }, 300)
      }
    }
  }, [practiceMode, isPaused, recordedDuration])
  
  // Get score function
  const handleGetScore = useCallback(async () => {
    try {
      setIsScoring(true)
      setScoringProgress(0)
      setScoringError(null)
      setScore(null)
      
      // Step 1: Read video file
      setScoringStep('Preparing video...')
      setScoringProgress(10)
      
      const fileInfo = await FileSystem.getInfoAsync(recordedVideoUri)
      
      if (!fileInfo.exists) {
        throw new Error('Recorded video file not found')
      }
      
      // Step 2: Upload via temp video API (handles conversion)
      setScoringStep('Uploading video...')
      setScoringProgress(20)
      
      const uploadResponse = await uploadTempVideo({
        uri: recordedVideoUri,
        name: `recording_${Date.now()}.mov`,
        mimeType: 'video/quicktime',
        onProgress: (progress) => {
          const normalizedProgress = Math.max(0, Math.min(100, progress))
          setScoringProgress(20 + Math.round((normalizedProgress / 100) * 40))
          setScoringStep(`Uploading video... ${Math.round(normalizedProgress)}%`)
        }
      })
      
      setScoringProgress(70)
      
      // Step 5: Call scoring API
      setScoringStep('Comparing with reference...')
      setScoringProgress(75)
      
      // Calculate precise end_time based on actual recorded duration
      // This ensures API compares the exact same duration for both videos
      const apiStartTime = practiceMode?.segmentStart || 0
      const apiSpeed = practiceMode?.playbackSpeed || 1.0
      const apiEndTime = practiceMode?.isActive 
        ? apiStartTime + recordedDuration  // Use actual recorded duration, not segmentEnd
        : recordedDuration
      
      const scoreResult = await getDanceScore(
        {
          url: videoUrl,
          start_time: apiStartTime,
          end_time: apiEndTime,
          speed: apiSpeed
        },
        uploadResponse.file_url,
        300000 // 5 minutes timeout
      )
      
      setScoringProgress(100)
      setScoringStep('Score received!')
      setScore(scoreResult)
      
      // Extract frame scores for visualization
      if (scoreResult.frame_scores && Array.isArray(scoreResult.frame_scores)) {
        setFrameScores(scoreResult.frame_scores)
      } else {
        setFrameScores([])
      }
      
    } catch (error: any) {
      console.error('❌ Scoring error:', error)
      
      // Handle different error types gracefully
      let errorMessage = 'Scoring unavailable'
      
      if (error.message) {
        // Check for specific error patterns
        if (error.message.includes('need at least one array to concatenate') || 
            error.message.includes('concatenate')) {
          errorMessage = 'Video analysis failed - try with full body visible'
        } else if (error.message.includes('timed out') || error.message.includes('timeout')) {
          errorMessage = 'Request timed out - please try again'
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
          errorMessage = 'Network error - check connection'
        } else if (error.message.includes('404') || error.message.includes('not found')) {
          errorMessage = 'Video not found - please retry'
        } else if (error.message.includes('500') || error.message.includes('internal')) {
          errorMessage = 'Server error - please retry'
        }
      }
      
      setScoringError(errorMessage)
    } finally {
      setIsScoring(false)
    }
  }, [recordedVideoUri, videoUrl, practiceMode, recordedDuration])
  
  // Export function - Shows options modal first
  const handleExport = useCallback(() => {
    setShowExportOptions(true)
  }, [])

  type ExportMode = 'side-by-side' | 'user-only' | 'reference-only'

  // Export process function - Upload, stitch, and save to gallery
  const handleExportProcess = useCallback(async (mode: ExportMode) => {
    try {
      setShowExportOptions(false)
      setIsExporting(true)
      setExportProgress(0)
      setExportError(null)
      setStitchedVideoUrl(null)
      setDownloadUrl(null)
      
      // Step 1: Read video file
      setExportStep('Preparing video...')
      setExportProgress(10)
      
      const fileInfo = await FileSystem.getInfoAsync(recordedVideoUri)
      
      if (!fileInfo.exists) {
        throw new Error('Recorded video file not found')
      }
      
      // Step 2: Upload via temp video API
      setExportStep('Uploading video...')
      setExportProgress(20)
      
      const uploadResponse = await uploadTempVideo({
        uri: recordedVideoUri,
        name: `recording_${Date.now()}.mov`,
        mimeType: 'video/quicktime',
        onProgress: (progress) => {
          const normalizedProgress = Math.max(0, Math.min(100, progress))
          const interpolated = 20 + (normalizedProgress / 100) * 30
          setExportProgress(interpolated)
          setExportStep(`Uploading video... ${Math.round(normalizedProgress)}%`)
        }
      })
      
      setExportProgress(50)
      
      // Step 4: Call stitch API
      setExportStep('Stitching videos...')
      setExportProgress(60)
      
      // Prepare stitch parameters with validation - use actual recorded duration
      const startTime = practiceMode?.isActive && practiceMode?.segmentStart !== undefined 
        ? Number(practiceMode.segmentStart) 
        : 0
      const endTime = practiceMode?.isActive
        ? startTime + Number(recordedDuration)  // Use actual recorded duration
        : Number(recordedDuration)
      const speed = practiceMode?.isActive && practiceMode?.playbackSpeed !== undefined
        ? Number(practiceMode.playbackSpeed)
        : 1.0
      
      // Validate parameters
      if (endTime <= startTime) {
        throw new Error('Invalid video segment: end time must be greater than start time')
      }
      
      if (speed < 0.5 || speed > 4.0) {
        throw new Error('Invalid speed: must be between 0.5 and 4.0')
      }
      
      const duration = endTime - startTime
      if (duration > 60) {
        throw new Error('Video segment too long: maximum 60 seconds')
      }
      
      const referenceVideoOnly = mode === 'reference-only'
      const userVideoOnly = mode === 'user-only'

      const shouldIncludeOverlay = !referenceVideoOnly &&
        !!aiScoreHistory &&
        aiScoreHistory.length > 0 &&
        typeof aiAverageScore === 'number' &&
        recordedDuration > 0

      const scoreHistory = aiScoreHistory ?? []

      const scoreOverlay = shouldIncludeOverlay ? {
        ai_scores: {
          score_history: scoreHistory,
          average_score: Number(aiAverageScore?.toFixed(1)),
          frame_rate: 30,
          video_duration: Number(recordedDuration.toFixed(2)),
        }
      } : undefined

      const stitchResult = await stitchVideos(
        {
          url: videoUrl,
          start_time: startTime,
          end_time: endTime,
          speed: speed
        },
        uploadResponse.file_url,
        300000, // 5 minutes timeout
        userVideoOnly,
        referenceVideoOnly,
        scoreOverlay
      )
      
      setExportProgress(90)
      
      // Save the URLs for download buttons
      setStitchedVideoUrl(stitchResult.stitched_video_url)
      setDownloadUrl(stitchResult.download_url)
      
      setExportProgress(100)
      setExportStep('Ready to download!')
      
      // Show success alert
      Alert.alert(
        'Export Complete! 🎉',
        'Your video is ready. Click the download or view buttons below to access it.',
        [{ text: 'OK' }]
      )
      
    } catch (error: any) {
      console.error('❌ Export error:', error)
      console.error('Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      })
      
      let errorMessage = 'Export failed'
      
      if (error.message) {
        // Check for validation errors first
        if (error.message.includes('Invalid video segment') || 
            error.message.includes('Invalid speed') ||
            error.message.includes('Video segment too long')) {
          errorMessage = error.message
        } else if (error.message.includes('timed out') || error.message.includes('timeout')) {
          errorMessage = 'Request timed out - please try again'
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
          errorMessage = 'Network error - check connection'
        } else if (error.message.includes('404') || error.message.includes('not found')) {
          errorMessage = 'Video not found - please retry'
        } else if (error.message.includes('500') || error.message.includes('internal')) {
          errorMessage = 'Server error - please retry'
        } else if (error.message.includes('422') || error.response?.status === 422) {
          errorMessage = 'Invalid request format - please retry'
          console.error('422 Error - Request validation failed. Check console for payload details.')
        }
      }
      
      setExportError(errorMessage)
    } finally {
      setIsExporting(false)
    }
  }, [recordedVideoUri, videoUrl, practiceMode, recordedDuration])
  
  // Download stitched video to gallery
  const handleDownloadToGallery = useCallback(async (url: string) => {
    try {
      // Request media library permissions
      const { status } = await MediaLibrary.requestPermissionsAsync()
      
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Please grant media library permission to save videos to your gallery.',
          [{ text: 'OK' }]
        )
        return
      }
      
      // Download file to local cache
      const filename = `dance_comparison_${Date.now()}.mp4`
      const downloadPath = FileSystem.cacheDirectory + filename
      
      Alert.alert('Downloading...', 'Your video is being downloaded.')
      
      const downloadResult = await FileSystem.downloadAsync(url, downloadPath)
      
      // Save to media library
      await MediaLibrary.createAssetAsync(downloadResult.uri)
      
      Alert.alert(
        'Success! 🎉',
        'Video saved to your gallery successfully.',
        [{ text: 'OK' }]
      )
    } catch (error: any) {
      console.error('❌ Download error:', error)
      Alert.alert(
        'Download Failed',
        'Could not save video to gallery. Please try again.',
        [{ text: 'OK' }]
      )
    }
  }, [])

  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {/* Background - Reference Video (paused) */}
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <Video
          source={{ uri: videoUrl }}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
          paused={true}
          repeat={false}
          muted={true}
        />
        
        {/* Dark overlay */}
        <View style={{ 
          position: 'absolute', 
          top: 0, 
          left: 0, 
          right: 0, 
          bottom: 0, 
          backgroundColor: 'rgba(0,0,0,0.7)' 
        }} />
      </View>

      {/* Bottom Drawer */}
      <View style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        overflow: 'hidden',
        maxHeight: SCREEN_HEIGHT * 0.95,
      }}>
        {/* Blur Background */}
        {Platform.OS === 'ios' ? (
          <BlurView
            tint={theme.dark ? "dark" : "light"}
            intensity={theme.dark ? 30 : 40}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
            }}
          />
        ) : (
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: theme.dark ? 'rgba(0,0,0,0.9)' : 'rgba(255,255,255,0.9)',
          }} />
        )}
        
        <View style={{
          paddingTop: 20,
          paddingBottom: 40,
          paddingHorizontal: 20,
        }}>
        {/* Handle bar */}
        <View style={{ alignItems: 'center', marginBottom: 16 }}>
          <View style={{
            width: 40,
            height: 4,
            backgroundColor: theme.colors.border,
            borderRadius: 2,
          }} />
        </View>

        {/* Title */}
        <Text style={{
          color: theme.colors.text,
          fontSize: 20,
          fontWeight: 'bold',
          marginBottom: 8,
          textAlign: 'center',
        }}>
          Compare Your Dance
        </Text>
        
        

        {/* Side-by-side videos */}
        <View style={{
          flexDirection: 'row',
          height: 300,
          gap: 1,
          marginBottom: 10,
          marginTop:10,
        }}>
          {/* Reference Video */}
          <View style={{ flex: 1 }}>
            
            <View style={{
              flex: 1,
              
              borderTopLeftRadius:8,
              borderBottomLeftRadius:8,
              overflow: 'hidden',
              backgroundColor: '#000',
            }}>
              <Video
                ref={referenceVideoRef}
                source={{ uri: videoUrl }}
                style={{ flex: 1 }}
                resizeMode="cover"
                paused={isPaused}
                repeat={false}
                muted={false}
                volume={1.0}
                rate={practiceMode?.playbackSpeed || 1.0}
                progressUpdateInterval={100}
                ignoreSilentSwitch="ignore"
                playInBackground={false}
                playWhenInactive={false}
                onLoad={() => {
                  setReferenceLoaded(true)
                  
                  // Initialize current time to segment start for practice mode, or 0 for full video
                  if (practiceMode?.isActive) {
                    setCurrentTime(0)
                  } else {
                    setCurrentTime(0)
                  }
                  
                  // Seek to segment start if practice mode
                  if (practiceMode?.isActive && referenceVideoRef.current) {
                    const segmentStart = practiceMode.segmentStart
                    referenceVideoRef.current.seek(segmentStart)
                  }
                }}
                onSeek={() => {
                  setReferenceVideoSeeked(true)
                }}
                onEnd={() => {
                  // Reset current time to 0
                  setCurrentTime(0)
                  
                  // Reset seek states for synchronized restart
                  setReferenceVideoSeeked(false)
                  setRecordedVideoSeeked(false)
                  
                  // Clear any existing seek timeout
                  if (seekTimeoutRef.current) {
                    clearTimeout(seekTimeoutRef.current)
                    seekTimeoutRef.current = null
                  }
                  
                  // Calculate start positions
                  const referenceSeekTime = practiceMode?.segmentStart || 0
                  
                  // Seek both videos back to start
                  if (referenceVideoRef.current) {
                    referenceVideoRef.current.seek(referenceSeekTime)
                  }
                  if (recordedVideoRef.current) {
                    recordedVideoRef.current.seek(0)
                  }
                  
                  // Record playback start time for progress tracking
                  playbackStartTimeRef.current = Date.now()
                  playbackStartVideoPositionRef.current = referenceSeekTime
                  
                  // Set timeout to resume playback after seeks complete
                  seekTimeoutRef.current = setTimeout(() => {
                    setIsPaused(false)
                    setIsPlaying(true)
                    seekTimeoutRef.current = null
                  }, 300)
                }}
                onProgress={(data) => {
                  handleReferenceProgress(data)
                  
                  // Update current time for slider sync
                  // Only update if not actively dragging the slider
                  if (!isSeeking) {
                    if (practiceMode?.isActive) {
                      // Calculate offset from segment start
                      const segmentStart = practiceMode.segmentStart
                      const offset = data.currentTime - segmentStart
                      // Only update if offset is valid (video has seeked to segment)
                      // Allow slight negative offset during initial seek
                      if (offset >= -0.1) {
                        setCurrentTime(Math.max(0, Math.min(offset, recordedDuration)))
                      }
                    } else {
                      // Use reference video time directly
                      setCurrentTime(data.currentTime)
                    }
                  }
                }}
              />
            </View>
          </View>

          {/* Recorded Video */}
          <View style={{ flex: 1 }}>
            
            <View style={{
              flex: 1,
              
              borderTopRightRadius:8,
              borderBottomRightRadius:8,
              overflow: 'hidden',
              backgroundColor: '#000',
            }}>
              <Video
                ref={recordedVideoRef}
                source={{ uri: recordedVideoUri }}
                style={{ flex: 1 }}
                resizeMode="cover"
                paused={isPaused}
                repeat={false}
                muted={true}
                onLoad={() => {
                  setRecordedLoaded(true)
                }}
                onSeek={() => {
                  setRecordedVideoSeeked(true)
                }}
                onEnd={() => {
                  // Reset current time to 0
                  setCurrentTime(0)
                  
                  // Reset seek states for synchronized restart
                  setReferenceVideoSeeked(false)
                  setRecordedVideoSeeked(false)
                  
                  // Clear any existing seek timeout
                  if (seekTimeoutRef.current) {
                    clearTimeout(seekTimeoutRef.current)
                    seekTimeoutRef.current = null
                  }
                  
                  // Calculate start positions
                  const referenceSeekTime = practiceMode?.segmentStart || 0
                  
                  // Seek both videos back to start
                  if (referenceVideoRef.current) {
                    referenceVideoRef.current.seek(referenceSeekTime)
                  }
                  if (recordedVideoRef.current) {
                    recordedVideoRef.current.seek(0)
                  }
                  
                  // Record playback start time for progress tracking
                  playbackStartTimeRef.current = Date.now()
                  playbackStartVideoPositionRef.current = referenceSeekTime
                  
                  // Set timeout to resume playback after seeks complete
                  seekTimeoutRef.current = setTimeout(() => {
                    setIsPaused(false)
                    setIsPlaying(true)
                    seekTimeoutRef.current = null
                  }, 300)
                }}
                progressUpdateInterval={100}
                onProgress={(data) => {
                  // Sync with recorded video progress when not seeking
                  // For non-practice mode, use recorded video as the time source
                  if (!isSeeking && !practiceMode?.isActive) {
                    setCurrentTime(data.currentTime)
                  }
                }}
              />
            </View>
          </View>
        </View>

        {/* AI Score History Graph - Shows above slider when AI enabled */}
        {aiEnabled && aiScoreHistory && aiScoreHistory.length > 0 && (
          <View style={{
            marginBottom: 12,
          }}>
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
              paddingHorizontal: 4,
            }}>
              <Text style={{ 
                color: theme.colors.text, 
                fontSize: 12, 
                fontWeight: '600',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
              }}>
                <MaterialIcons name="auto-awesome" size={14} color="#FFD700" />
                AI Score Over Time
              </Text>
              {aiAverageScore !== undefined && (
                <Text style={{ 
                  color: '#FFD700', 
                  fontSize: 11, 
                  fontWeight: '600' 
                }}>
                  Avg: {Math.round(aiAverageScore)}/100
                </Text>
              )}
            </View>
            <View style={{
              height: 60,
              flexDirection: 'row',
              alignItems: 'flex-end',
              backgroundColor: 'rgba(0,0,0,0.3)',
              borderRadius: 8,
              overflow: 'hidden',
              paddingHorizontal: 2,
              paddingBottom: 2,
              position: 'relative',
            }}>
              {/* Render bars for each AI score */}
              {aiScoreHistory.map((scoreValue, index) => {
                // Score is already 0-100
                const normalizedScore = Math.max(0, Math.min(100, scoreValue))
                // Calculate bar height (max 54px to leave room for padding)
                const barHeight = Math.max(2, (normalizedScore / 100) * 54)
                
                // Color based on score: red (low) -> orange (medium) -> green (high)
                let barColor = '#EF4444' // red for low scores (0-40)
                if (normalizedScore > 70) {
                  barColor = '#10B981' // green for high scores (70-100)
                } else if (normalizedScore > 40) {
                  barColor = '#F59E0B' // orange for medium scores (40-70)
                }
                
                return (
                  <View
                    key={index}
                    style={{
                      flex: 1,
                      height: barHeight,
                      backgroundColor: barColor,
                      marginHorizontal: 0.3,
                      borderTopLeftRadius: 1.5,
                      borderTopRightRadius: 1.5,
                      opacity: 0.85,
                    }}
                  />
                )
              })}
              
              {/* Current position indicator line */}
              {recordedDuration > 0 && (
                <View style={{
                  position: 'absolute',
                  left: `${(currentTime / recordedDuration) * 100}%`,
                  top: 0,
                  bottom: 0,
                  width: 2,
                  backgroundColor: 'white',
                  zIndex: 10,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 0 },
                  shadowOpacity: 0.6,
                  shadowRadius: 3,
                  elevation: 5,
                }}
                />
              )}
            </View>
          </View>
        )}

        {/* Frame Scores Graph - Shows above slider when available (backend scoring) */}
        {frameScores.length > 0 && (
          <View style={{
            height: 60,
            flexDirection: 'row',
            alignItems: 'flex-end',
            backgroundColor: 'rgba(0,0,0,0.3)',
            borderRadius: 8,
            overflow: 'hidden',
            paddingHorizontal: 2,
            paddingBottom: 2,
            marginBottom: 12,
            position: 'relative',
          }}>
            {/* Render bars for each frame score */}
            {frameScores.map((scoreValue, index) => {
              // Normalize score to 0-100%
              const normalizedScore = Math.max(0, Math.min(100, scoreValue * 100))
              // Calculate bar height (max 54px to leave room for padding)
              const barHeight = Math.max(2, (normalizedScore / 100) * 54)
              
              // Color based on score: red (low) -> orange (medium) -> green (high)
              let barColor = '#EF4444' // red for low scores (0-40%)
              if (normalizedScore > 70) {
                barColor = '#10B981' // green for high scores (70-100%)
              } else if (normalizedScore > 40) {
                barColor = '#F59E0B' // orange for medium scores (40-70%)
              }
              
              return (
                <View
                  key={index}
                  style={{
                    flex: 1,
                    height: barHeight,
                    backgroundColor: barColor,
                    marginHorizontal: 0.3,
                    borderTopLeftRadius: 1.5,
                    borderTopRightRadius: 1.5,
                    opacity: 0.85,
                  }}
                />
              )
            })}
            
            {/* Current position indicator line */}
            {recordedDuration > 0 && (
              <View style={{
                position: 'absolute',
                left: `${(currentTime / recordedDuration) * 100}%`,
                top: 0,
                bottom: 0,
                width: 2,
                backgroundColor: 'white',
                zIndex: 10,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.6,
                shadowRadius: 3,
                elevation: 5,
              }}
              />
            )}
          </View>
        )}

        {/* Video Progress Slider */}
        <View style={{ marginBottom: 24 }}>
          <Slider
            style={{ width: '100%', height: 20 }}
            minimumValue={0}
            maximumValue={recordedDuration > 0 ? recordedDuration : 1}
            value={Math.min(currentTime, recordedDuration > 0 ? recordedDuration : 1)}
            onValueChange={onSeek}
            onSlidingStart={onSeekStart}
            onSlidingComplete={onSeekComplete}
            minimumTrackTintColor={theme.colors.tint}
            maximumTrackTintColor="rgba(255, 255, 255, 0.3)"
            thumbTintColor="white"
            disabled={recordedDuration <= 0}
          />
        </View>

        {/* Playback Controls */}
        <View style={{
          flexDirection: 'row',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 16,
          marginBottom: 24,
        }}>
          {/* Restart Button */}
          <TouchableOpacity
            onPress={handleRestart}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="replay" size={24} color="#000" />
          </TouchableOpacity>

          {/* Play/Pause Button */}
          <TouchableOpacity
            onPress={handlePlayPause}
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: theme.colors.tint,
              alignItems: 'center',
              justifyContent: 'center',
              elevation: 4,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.25,
              shadowRadius: 4,
            }}
          >
            <MaterialIcons
              name={isPaused ? 'play-arrow' : 'pause'}
              size={32}
              color="white"
            />
          </TouchableOpacity>
          
          {/* Export Button */}
          <TouchableOpacity
            onPress={handleExport}
            disabled={isExporting}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: isExporting ? 'rgba(16, 185, 129, 0.5)' : 'rgba(16, 185, 129, 0.9)',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isExporting ? 0.7 : 1,
            }}
          >
            {isExporting ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <MaterialIcons name="ios-share" size={24} color="white" />
            )}
          </TouchableOpacity>
        </View>
        
        {/* Export Options Modal */}
        <Modal
          visible={showExportOptions}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowExportOptions(false)}
        >
          <View style={{
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            justifyContent: 'center',
            alignItems: 'center',
          }}>
            <View style={{
              borderRadius: 24,
              padding: 24,
              width: SCREEN_WIDTH * 0.85,
              maxWidth: 400,
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: theme.dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.1)',
            }}>
              {/* Blur Background (like ReviewDrawer) */}
              {Platform.OS === 'ios' ? (
                <BlurView
                  tint={theme.dark ? "dark" : "light"}
                  intensity={theme.dark ? 30 : 40}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                  }}
                />
              ) : (
                <View style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: theme.dark ? 'rgba(0,0,0,0.9)' : 'rgba(255,255,255,0.9)',
                }} />
              )}
              
              <Text style={{
                color: theme.colors.text,
                fontSize: 20,
                fontWeight: '700',
                marginBottom: 8,
                textAlign: 'center',
              }}>
                Choose Export Option
              </Text>
              <Text style={{
                color: theme.colors.textSecondary || theme.colors.textDim || (theme.dark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)'),
                fontSize: 14,
                marginBottom: 24,
                textAlign: 'center',
              }}>
                Select how you want to export your video
              </Text>
              
              {/* Reference Video Only Option */}
              <TouchableOpacity
                onPress={() => handleExportProcess('reference-only')}
                style={{
                  backgroundColor: theme.dark ? 'rgba(99, 102, 241, 0.2)' : 'rgba(99, 102, 241, 0.1)',
                  borderRadius: 16,
                  padding: 20,
                  marginBottom: 12,
                  borderWidth: 2,
                  borderColor: 'rgba(99, 102, 241, 0.5)',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                  <MaterialIcons name="ondemand-video" size={24} color="#6366f1" />
                  <Text style={{
                    color: theme.colors.text,
                    fontSize: 18,
                    fontWeight: '600',
                    marginLeft: 12,
                  }}>
                    Reference Clip
                  </Text>
                </View>
                <Text style={{
                  color: theme.colors.textSecondary || theme.colors.textDim || (theme.dark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)'),
                  fontSize: 13,
                  marginTop: 4,
                }}>
                  Export only the reference video segment (no AI overlay)
                </Text>
              </TouchableOpacity>

              {/* My Video Option */}
              <TouchableOpacity
                onPress={() => handleExportProcess('user-only')}
                style={{
                  backgroundColor: theme.dark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.1)',
                  borderRadius: 16,
                  padding: 20,
                  marginBottom: 12,
                  borderWidth: 2,
                  borderColor: 'rgba(16, 185, 129, 0.5)',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                  <MaterialIcons name="videocam" size={24} color="#10b981" />
                  <Text style={{
                    color: theme.colors.text,
                    fontSize: 18,
                    fontWeight: '600',
                    marginLeft: 12,
                  }}>
                    My Video
                  </Text>
                </View>
                <Text style={{
                  color: theme.colors.textSecondary || theme.colors.textDim || (theme.dark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)'),
                  fontSize: 13,
                  marginTop: 4,
                }}>
                  Export only your recorded video with reference audio
                </Text>
              </TouchableOpacity>
              
              {/* Both Videos Side by Side Option */}
              <TouchableOpacity
                onPress={() => handleExportProcess('side-by-side')}
                style={{
                  backgroundColor: theme.dark ? 'rgba(59, 130, 246, 0.2)' : 'rgba(59, 130, 246, 0.1)',
                  borderRadius: 16,
                  padding: 20,
                  marginBottom: 24,
                  borderWidth: 2,
                  borderColor: 'rgba(59, 130, 246, 0.5)',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                  <MaterialIcons name="view-column" size={24} color="#3b82f6" />
                  <Text style={{
                    color: theme.colors.text,
                    fontSize: 18,
                    fontWeight: '600',
                    marginLeft: 12,
                  }}>
                    Both Videos Side by Side
                  </Text>
                </View>
                <Text style={{
                  color: theme.colors.textSecondary || theme.colors.textDim || (theme.dark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)'),
                  fontSize: 13,
                  marginTop: 4,
                }}>
                  Export your video and reference video side by side
                </Text>
              </TouchableOpacity>
              
              {/* Cancel Button */}
              <TouchableOpacity
                onPress={() => setShowExportOptions(false)}
                style={{
                  backgroundColor: theme.dark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
                  borderRadius: 12,
                  padding: 16,
                  alignItems: 'center',
                }}
              >
                <Text style={{
                  color: theme.colors.text,
                  fontSize: 16,
                  fontWeight: '600',
                }}>
                  Cancel
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        
        {/* Export Progress Modal (overlay on top) */}
        {isExporting && (
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
          }}>
            <View style={{
              backgroundColor: 'rgba(0, 0, 0, 0.95)',
              paddingHorizontal: 32,
              paddingVertical: 24,
              borderRadius: 16,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.2)',
              minWidth: 200,
            }}>
              <ActivityIndicator size="large" color="#10b981" />
              <Text style={{ color: 'white', fontSize: 16, fontWeight: '600', marginTop: 16 }}>
                Exporting... {Math.round(exportProgress)}%
              </Text>
              <Text style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: 13, marginTop: 8, textAlign: 'center' }}>
                {exportStep}
              </Text>
            </View>
          </View>
        )}
        
        {/* Export Result Modal (shows success/error after export) */}
        <Modal
          visible={(!!exportError && !isExporting) || (!!(stitchedVideoUrl || downloadUrl) && !isExporting)}
          animationType="slide"
          transparent={true}
          onRequestClose={() => {
            setExportError(null)
            setStitchedVideoUrl(null)
            setDownloadUrl(null)
          }}
        >
          <View style={{
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            justifyContent: 'flex-end',
          }}>
            {/* Blur Background (like ReviewDrawer) */}
            <View style={{
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              overflow: 'hidden',
              maxHeight: SCREEN_HEIGHT * 0.5,
            }}>
              {Platform.OS === 'ios' ? (
                <BlurView
                  tint={theme.dark ? "dark" : "light"}
                  intensity={theme.dark ? 30 : 40}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                  }}
                />
              ) : (
                <View style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: theme.dark ? 'rgba(0,0,0,0.9)' : 'rgba(255,255,255,0.9)',
                }} />
              )}
              
              <View style={{
                paddingTop: 20,
                paddingBottom: 40,
                paddingHorizontal: 20,
              }}>
                {/* Handle bar */}
                <View style={{ alignItems: 'center', marginBottom: 20 }}>
                  <View style={{
                    width: 40,
                    height: 4,
                    backgroundColor: theme.colors.border,
                    borderRadius: 2,
                  }} />
                </View>
                
                {/* Export Error */}
                {exportError && (
                  <>
                    <View style={{ alignItems: 'center', marginBottom: 20 }}>
                      <MaterialIcons name="error-outline" size={48} color="#FF6B6B" />
                      <Text style={{ 
                        color: theme.colors.text, 
                        fontSize: 20, 
                        fontWeight: 'bold',
                        marginTop: 12,
                        marginBottom: 8
                      }}>
                        Export Failed
                      </Text>
                      <Text style={{ 
                        color: theme.colors.textDim, 
                        fontSize: 14, 
                        textAlign: 'center',
                        marginBottom: 20
                      }}>
                        {exportError}
                      </Text>
                    </View>
                    
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <TouchableOpacity
                        onPress={() => {
                          setExportError(null)
                        }}
                        style={{
                          flex: 1,
                          paddingVertical: 14,
                          borderRadius: 12,
                          backgroundColor: 'rgba(255, 255, 255, 0.9)',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: '#000', fontWeight: '600', fontSize: 14 }}>
                          Close
                        </Text>
                      </TouchableOpacity>
                      
                      <TouchableOpacity
                        onPress={() => {
                          setExportError(null)
                          handleExport()
                        }}
                        style={{
                          flex: 1,
                          paddingVertical: 14,
                          borderRadius: 12,
                          backgroundColor: '#10b981',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>
                          Retry
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
                
                {/* Export Success */}
                {(stitchedVideoUrl || downloadUrl) && !exportError && (
                  <>
                    <View style={{ alignItems: 'center', marginBottom: 20 }}>
                      <MaterialIcons name="check-circle" size={48} color="#10b981" />
                      <Text style={{ 
                        color: theme.colors.text, 
                        fontSize: 20, 
                        fontWeight: 'bold',
                        marginTop: 12,
                        marginBottom: 8
                      }}>
                        Export Complete! 🎉
                      </Text>
                      <Text style={{ 
                        color: theme.colors.textDim, 
                        fontSize: 14, 
                        textAlign: 'center',
                        marginBottom: 20
                      }}>
                        Your side-by-side video is ready
                      </Text>
                    </View>
                    
                    <View style={{ gap: 12 }}>
                      {/* Download Button */}
                      <TouchableOpacity
                        onPress={() => {
                          const urlToDownload = downloadUrl || stitchedVideoUrl
                          if (urlToDownload) {
                            handleDownloadToGallery(urlToDownload)
                          }
                        }}
                        style={{
                          paddingVertical: 16,
                          borderRadius: 12,
                          backgroundColor: '#10b981',
                          alignItems: 'center',
                          flexDirection: 'row',
                          justifyContent: 'center',
                          gap: 8,
                        }}
                      >
                        <MaterialIcons name="download" size={20} color="white" />
                        <Text style={{ color: 'white', fontWeight: '600', fontSize: 15 }}>
                          Download to Gallery
                        </Text>
                      </TouchableOpacity>
                      
                      {/* Close Button */}
                      <TouchableOpacity
                        onPress={() => {
                          setStitchedVideoUrl(null)
                          setDownloadUrl(null)
                        }}
                        style={{
                          paddingVertical: 16,
                          borderRadius: 12,
                          backgroundColor: 'rgba(255, 255, 255, 0.9)',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: '#000', fontWeight: '600', fontSize: 15 }}>
                          Close
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            </View>
          </View>
        </Modal>

        {/* Info Strip - Shows Duration / Loading / Score / AI Score */}
        <View style={{
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          padding: 12,
          borderRadius: 12,
          marginBottom: 20,
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.1)',
        }}>
          {/* Default: Duration Info with AI Score if available */}
          {!isScoring && !score && !scoringError && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: 12 }}>
              ⏱️ Duration: {Math.floor(recordedDuration)}s
              {practiceMode?.isActive && ` • ${practiceMode.playbackSpeed}x speed`}
            </Text>
              {aiEnabled && aiScoreHistory && aiScoreHistory.length > 0 && aiAverageScore !== undefined && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <MaterialIcons name="auto-awesome" size={16} color="#FFD700" />
                  <Text style={{ color: '#FFD700', fontSize: 12, fontWeight: '600' }}>
                    AI: {Math.round(aiAverageScore)}/100
                  </Text>
                </View>
              )}
            </View>
          )}
          
          {/* Loading State */}
          {isScoring && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <ActivityIndicator size="small" color="white" />
                <Text style={{ color: 'white', fontSize: 12, fontWeight: '600', marginLeft: 8 }}>
                  Getting score...
                </Text>
              </View>
              <Text style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: 12, fontWeight: '600' }}>
                {Math.round(scoringProgress)}%
              </Text>
            </View>
          )}
          
          {/* Score Display */}
          {score && !isScoring && (
            <View style={{ width: '100%' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                {/* Left side: Score */}
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <MaterialIcons name="stars" size={20} color={theme.colors.tint} />
                  <Text style={{ color: 'white', fontSize: 16, fontWeight: 'bold', marginLeft: 6 }}>
                    {score.overall_similarity !== undefined && score.overall_similarity !== null 
                      ? Math.round(score.overall_similarity * 100) 
                      : 'N/A'}/100
                  </Text>
                </View>
                
                {/* Right side: Visualization buttons */}
                {score.visualization_url && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.2)',
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 16,
                        flexDirection: 'row',
                        alignItems: 'center',
                      }}
                      onPress={() => {
                        Linking.openURL(score.visualization_url).catch(() => {
                          Alert.alert('Error', 'Could not open visualization video')
                        })
                      }}
                    >
                      <MaterialIcons name="visibility" size={14} color="white" />
                      <Text style={{ color: 'white', fontSize: 12, fontWeight: '600', marginLeft: 4 }}>
                        View
                      </Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.2)',
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 16,
                        flexDirection: 'row',
                        alignItems: 'center',
                      }}
                      onPress={() => {
                        Linking.openURL(score.visualization_url).catch(() => {
                          Alert.alert('Error', 'Could not download visualization video')
                        })
                      }}
                    >
                      <MaterialIcons name="download" size={14} color="white" />
                      <Text style={{ color: 'white', fontSize: 12, fontWeight: '600', marginLeft: 4 }}>
                        Download
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              
              {/* Encouraging message based on score */}
              {score.overall_similarity !== undefined && score.overall_similarity !== null && (
                <Text style={{ 
                  color: 'rgba(255, 255, 255, 0.6)', 
                  fontSize: 11, 
                  marginTop: 6,
                  textAlign: 'left',
                }}>
                  {(() => {
                    const roundedScore = Math.round(score.overall_similarity * 100)
                    if (roundedScore <= 20) return "No stress, Keep Practicing and having fun"
                    if (roundedScore <= 40) return "Good work, Try to feel the rhythm more"
                    if (roundedScore <= 60) return "Nice, you are getting the hang of it, already performing better than 75% dancers"
                    if (roundedScore <= 80) return "Amazing, performing better than 90% of dancers"
                    return "That's how OGs do it"
                  })()}
                </Text>
              )}
            </View>
          )}
          
          {/* Error State */}
          {scoringError && !isScoring && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <MaterialIcons name="error-outline" size={14} color="#FF6B6B" />
                <Text style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: 12, marginLeft: 6 }}>
                  Scoring unavailable
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setScoringError(null)
                  handleGetScore()
                }}
                style={{
                  paddingVertical: 4,
                  paddingHorizontal: 10,
                  borderRadius: 4,
                  backgroundColor: theme.colors.tint,
                }}
              >
                <Text style={{ color: 'white', fontSize: 11, fontWeight: '600' }}>
                  Retry
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Action Buttons */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            onPress={() => {
              // Pause videos to release any locks (react-native-video doesn't need explicit unload)
              setIsPaused(true)
              
              // Small delay to ensure videos are paused before cleanup
              setTimeout(() => {
                onClose()
              }, 100)
            }}
            style={{
              flex: 1,
              paddingVertical: 16,
              paddingHorizontal: 16,
              borderRadius: 12,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              alignItems: 'center',
              flexDirection: 'row',
              gap: 6,
            }}
          >
            <MaterialIcons name="close" size={18} color="#000" />
            <Text style={{ color: '#000', fontWeight: '600', fontSize: 13 }}>
              Close
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              // Pause videos before retaking
              setIsPaused(true)
              
              // Small delay to ensure videos are paused before cleanup
              setTimeout(() => {
                onRetake()
              }, 100)
            }}
            style={{
              flex: 1,
              paddingVertical: 16,
              paddingHorizontal: 16,
              borderRadius: 12,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              alignItems: 'center',
              flexDirection: 'row',
              gap: 6,
            }}
          >
            <MaterialIcons name="refresh" size={18} color="#000" />
            <Text style={{ color: '#000', fontWeight: '600', fontSize: 13 }}>
              Retake
            </Text>
          </TouchableOpacity>
        </View>
        </View>
      </View>
    </View>
  )
}
