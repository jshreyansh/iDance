import React, { useState, useRef, useEffect, useCallback } from 'react'
import { View, Text, TouchableOpacity, Dimensions, StatusBar, Alert, Modal, ActivityIndicator, Linking, Platform } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import Video from 'react-native-video'
import Slider from '@react-native-community/slider'
import * as FileSystem from 'expo-file-system'
import { uploadTempVideo, getDanceScore, stitchVideos } from '@/infra/api/endpoints/video.api'
import { BlurView } from 'expo-blur'
import * as MediaLibrary from 'expo-media-library'
import { Audio } from 'expo-av'
import { Analytics } from '@/services/analytics'
import { getAsyncJobProgress, getAsyncJobStatusText } from '@/utils/asyncJobStatus'

// Conditionally import VisionCamera only for native platforms
let VisionCamera: any = null
let useCameraDevice: any = () => null
let useCameraPermission: any = () => ({ hasPermission: false, requestPermission: () => Promise.resolve(false) })
let useCameraFormat: any = () => null

if (Platform.OS !== 'web') {
  const visionCameraModule = require('react-native-vision-camera')
  VisionCamera = visionCameraModule.Camera
  useCameraDevice = visionCameraModule.useCameraDevice
  useCameraPermission = visionCameraModule.useCameraPermission
  useCameraFormat = visionCameraModule.useCameraFormat
}

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window')
const countdownBeat = require('../../assets/snare.mp3')

type RecordingState = 'loading' | 'preview' | 'countdown' | 'recording' | 'review' | 'hidden'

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
  onClose: () => void
  onSave?: (videoUri: string, duration: number) => void
}

interface RecordedVideo {
  uri: string
  duration: number
}

export function RecordingOverlay({
  visible,
  videoUrl,
  initialTimestamp = 0,
  practiceMode,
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
  const [retakeCount, setRetakeCount] = useState<number>(0)

  // Vision Camera setup (only on native)
  const { hasPermission: visionCameraPermission, requestPermission: requestVisionCameraPermission } = useCameraPermission()
  const frontDevice = useCameraDevice('front')
  const cameraFormat = useCameraFormat(frontDevice, [
    { videoResolution: { width: 1920, height: 1080 } },  // Force Full HD 1080p
    { fps: 30 },                                          // Smooth 30 FPS
    { videoStabilizationMode: 'auto' },                  // Reduce shake for better quality
  ])

  const [viewMode, setViewMode] = useState<'side-by-side' | 'pip' | 'pip-reverse'>('side-by-side')
  const [showViewModeDropdown, setShowViewModeDropdown] = useState(false)
  const [isSwitchingViewMode, setIsSwitchingViewMode] = useState(false)
  const viewModeSwitchTimer = useRef<NodeJS.Timeout | null>(null)
  
  
  // Refs
  const referenceVideoRef = useRef<any>(null)
  const cameraRef = useRef<any>(null)
  const recordingTimer = useRef<NodeJS.Timeout | null>(null)
  const countdownTimer = useRef<NodeJS.Timeout | null>(null)
  const cameraReadyRef = useRef<boolean>(false)
  const isStartingRecording = useRef<boolean>(false)
  const loadingTimeoutTimer = useRef<NodeJS.Timeout | null>(null)
  const seekAttemptTimer = useRef<NodeJS.Timeout | null>(null)
  const countdownSoundRef = useRef<Audio.Sound | null>(null)
  const canShowRecordingViews =
    recordingState === 'loading' ||
    recordingState === 'preview' ||
    recordingState === 'countdown' ||
    recordingState === 'recording'
  
  // Sync cameraReady state with ref
  useEffect(() => {
    cameraReadyRef.current = cameraReady
  }, [cameraReady])

  useEffect(() => {
    if (!visible) return

    if (viewModeSwitchTimer.current) {
      clearTimeout(viewModeSwitchTimer.current)
      viewModeSwitchTimer.current = null
    }

    setIsSwitchingViewMode(true)
    setCameraReady(false)
    cameraReadyRef.current = false

    viewModeSwitchTimer.current = setTimeout(() => {
      setIsSwitchingViewMode(false)
      viewModeSwitchTimer.current = null
    }, 500)

    return () => {
      if (viewModeSwitchTimer.current) {
        clearTimeout(viewModeSwitchTimer.current)
        viewModeSwitchTimer.current = null
      }
    }
  }, [viewMode, visible])
  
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
      
      // Set 5-second initial timeout for loading state
      loadingTimeoutTimer.current = setTimeout(() => {
        setLoadingTimeout(true)
        setLoadingStatus('Taking longer than usual...')
      }, 5000)
    }
    
    setupCamera()
  }, [visible])
  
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
    setViewMode('side-by-side')
    setShowViewModeDropdown(false)
  }, [deleteRecordedVideo])
  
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
      
      // Video is already positioned at correct timestamp from preview state
      // Just unpause to start playback
      setReferenceVideoPaused(false)

      // Track recording start
      Analytics.recordingStart('regular_recording', videoUrl)

      // Start Vision Camera recording
      await cameraRef.current.startRecording({
        onRecordingFinished: async (video: any) => {
          setIsRecordingActive(false)
          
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
              // Track successful recording completion
              Analytics.recordingComplete(Math.round(actualDuration * 1000), 'regular_recording')
            } else {
              console.error('❌ Failed to copy video to cache')
              Analytics.recordingFailed('Failed to save recording', 'regular_recording')
              Alert.alert('Error', 'Failed to save recording. Please try again.')
              onClose()
            }
          } else {
            console.error('❌ No video path in recording result')
            Analytics.recordingFailed('No video path in recording result', 'regular_recording')
          }
        },
        onRecordingError: (error: any) => {
          console.error('❌ Recording error:', error)
          setIsRecordingActive(false)
          Analytics.recordingFailed(error.message || 'Recording error', 'regular_recording')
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
      isStartingRecording.current = false
      Analytics.recordingFailed(error.message || 'Start recording error', 'regular_recording')
      Alert.alert('Recording Failed', error.message)
      onClose()
    }
  }, [cameraReady, practiceMode, recordingStartTime, onClose, isRecordingActive])

  // Stop recording
  const stopRecording = useCallback(async () => {
    if (!isRecordingActive || !cameraRef.current) {
      return
    }
    
    setIsRecordingActive(false)
    
    if (recordingTimer.current) {
      clearInterval(recordingTimer.current)
      recordingTimer.current = null
    }
    
    try {
      await cameraRef.current.stopRecording()
    } catch (error) {
      console.error('❌ Stop recording error:', error)
    }
  }, [isRecordingActive])
  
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
    // Increment and track retake action
    const newRetakeCount = retakeCount + 1
    setRetakeCount(newRetakeCount)
    Analytics.retake(newRetakeCount, 'regular_recording')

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
  }, [deleteRecordedVideo, practiceMode, initialTimestamp, retakeCount])

  const ensureCountdownSound = useCallback(async (): Promise<Audio.Sound> => {
    if (countdownSoundRef.current) {
      return countdownSoundRef.current
    }
    const { sound } = await Audio.Sound.createAsync(countdownBeat, { shouldPlay: false })
    countdownSoundRef.current = sound
    return sound
  }, [])

  const playCountdownBeat = useCallback(async () => {
    try {
      const sound = await ensureCountdownSound()
      await sound.setPositionAsync(0)
      await sound.playAsync()
    } catch (error) {
      console.warn('⚠️ Countdown beat failed:', error)
    }
  }, [ensureCountdownSound])

  useEffect(() => {
    if (visible) {
      ensureCountdownSound().catch(() => {})
    }

    return () => {
      if (countdownSoundRef.current) {
        countdownSoundRef.current.unloadAsync().catch(() => {})
        countdownSoundRef.current = null
      }
    }
  }, [visible, ensureCountdownSound])

  // Start countdown
  const startCountdown = useCallback(() => {
    // Clear any existing countdown timer
    if (countdownTimer.current) {
      clearInterval(countdownTimer.current)
      countdownTimer.current = null
    }

    setCountdownNumber(5)
    playCountdownBeat()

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
        } else {
          playCountdownBeat()
        }
        return prev + 1
      })
    }, 1000) // 600ms per count
  }, [playCountdownBeat, startRecording])
  
  const renderReferenceVideo = (style: any) => (
    <Video
      ref={referenceVideoRef}
      source={{ uri: videoUrl }}
      style={style}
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

        if (referenceVideoRef.current) {
          const seekTime = practiceMode?.isActive ? practiceMode.segmentStart : (initialTimestamp || 0)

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
        if (recordingState === 'recording' && practiceMode?.isActive) {
          const currentTime = data.currentTime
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
    />
  )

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
        
        {/* Recording Layouts */}
        {canShowRecordingViews && (
          <>
            {viewMode === 'side-by-side' && !isSwitchingViewMode && (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 }}>
                <View style={{ flexDirection: 'row', width: '100%', height: 320, gap: 1 }}>
                  <View style={{ flex: 1, backgroundColor: 'black', borderRadius: 8, overflow: 'hidden' }}>
                    {renderReferenceVideo({ width: '100%', height: '100%' })}
                  </View>
                  <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.2)' }} />
                  <View style={{ flex: 1, backgroundColor: 'black', borderRadius: 8, overflow: 'hidden', position: 'relative' }}>
                    {frontDevice && visionCameraPermission && cameraFormat ? (
                      <VisionCamera
                        style={{ flex: 1 }}
                        device={frontDevice}
                        format={cameraFormat}
                        isActive={viewMode === 'side-by-side' && !isSwitchingViewMode && canShowRecordingViews}
                        ref={cameraRef}
                        video={true}
                        audio={false}
                        onInitialized={() => {
                          if (!isSwitchingViewMode) {
                            setCameraReady(true)
                            cameraReadyRef.current = true
                          }
                        }}
                        onError={(error: any) => {
                          console.error('❌ Camera error:', error)
                          Alert.alert('Camera Error', error.message)
                        }}
                      />
                    ) : (
                      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                        <ActivityIndicator size="large" color="white" />
                        <Text style={{ color: 'white', marginTop: 12 }}>Preparing camera...</Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            )}

            {viewMode === 'pip' && canShowRecordingViews && (
              <>
                <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
                  {renderReferenceVideo({ flex: 1 })}
                </View>
                {frontDevice && visionCameraPermission && cameraFormat && !isSwitchingViewMode && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 80,
                      right: 20,
                      width: 120,
                      height: 160,
                      borderRadius: 12,
                      overflow: 'hidden',
                      borderWidth: 2,
                      borderColor: 'white',
                      backgroundColor: 'black',
                    }}
                  >
                    <VisionCamera
                      style={{ flex: 1 }}
                      device={frontDevice}
                      format={cameraFormat}
                      isActive={viewMode === 'pip' && !isSwitchingViewMode && canShowRecordingViews}
                      ref={cameraRef}
                      video={true}
                      audio={false}
                      onInitialized={() => {
                        if (!isSwitchingViewMode) {
                          setCameraReady(true)
                          cameraReadyRef.current = true
                        }
                      }}
                      onError={(error: any) => {
                        console.error('❌ Camera error:', error)
                        Alert.alert('Camera Error', error.message)
                      }}
                    />
                  </View>
                )}
              </>
            )}

            {viewMode === 'pip-reverse' && canShowRecordingViews && (
              <>
                {frontDevice && visionCameraPermission && cameraFormat && !isSwitchingViewMode ? (
                  <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
                    <VisionCamera
                      style={{ flex: 1 }}
                      device={frontDevice}
                      format={cameraFormat}
                      isActive={viewMode === 'pip-reverse' && !isSwitchingViewMode && canShowRecordingViews}
                      ref={cameraRef}
                      video={true}
                      audio={false}
                      onInitialized={() => {
                        if (!isSwitchingViewMode) {
                          setCameraReady(true)
                          cameraReadyRef.current = true
                        }
                      }}
                      onError={(error: any) => {
                        console.error('❌ Camera error:', error)
                        Alert.alert('Camera Error', error.message)
                      }}
                    />
                  </View>
                ) : !frontDevice || !visionCameraPermission || !cameraFormat ? (
                  <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: 'black' }}>
                    <ActivityIndicator size="large" color="white" />
                    <Text style={{ color: 'white', marginTop: 12 }}>Camera unavailable</Text>
                  </View>
                ) : null}

                {isSwitchingViewMode && (
                  <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'black' }} />
                )}

                <View
                  style={{
                    position: 'absolute',
                    top: 80,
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
                  }}
                >
                  {renderReferenceVideo({ width: '100%', height: '100%' })}
                </View>
              </>
            )}
          </>
        )}

        {isSwitchingViewMode && (
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.5)',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 9998,
            }}
          >
            <View style={{ alignItems: 'center', gap: 12 }}>
              <ActivityIndicator size="large" color="white" />
              <Text style={{ color: 'white', fontSize: 14, fontWeight: '600' }}>Switching view mode...</Text>
            </View>
          </View>
        )}
        
        {/* Loading Overlay */}
        {recordingState === 'loading' && (
          <View style={{ 
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center', 
            alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.7)'
          }}>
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
          </View>
        )}
        
        {/* Preview Overlay - Shows "Start Recording" button */}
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
            {/* Center: Info */}
            <View style={{ alignItems: 'center', marginBottom: 120 }}>
              <Text style={{
                color: 'white',
                fontSize: 24,
                fontWeight: 'bold',
                textAlign: 'center',
                textShadowColor: 'rgba(0,0,0,0.8)',
                textShadowOffset: { width: 0, height: 2 },
                textShadowRadius: 4,
                marginBottom: 12,
              }}>
                {practiceMode?.isActive ? 'Practice Mode Ready' : 'Ready to Record'}
              </Text>
              
              {practiceMode?.isActive && (
                <View style={{
                  backgroundColor: 'rgba(0,0,0,0.8)',
                  paddingHorizontal: 20,
                  paddingVertical: 12,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.2)',
                }}>
                  <Text style={{ color: 'white', fontSize: 14, fontWeight: '600', textAlign: 'center', marginBottom: 4 }}>
                    Practice Settings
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
            
            {/* Bottom: Start Button (Positioned absolutely at bottom) */}
            <View style={{ position: 'absolute', bottom: 40, alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => {
                  startCountdown()
                  setRecordingState('countdown')
                }}
                style={{
                  paddingHorizontal: 48,
                  paddingVertical: 20,
                  borderRadius: 32,
                  backgroundColor: theme.colors.tint,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  elevation: 8,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                }}
              >
                <MaterialIcons name="fiber-manual-record" size={28} color="white" />
                <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold' }}>
                  Start Recording
                </Text>
              </TouchableOpacity>
              
              <Text style={{ 
                color: 'rgba(255,255,255,0.7)', 
                fontSize: 14, 
                marginTop: 16,
                textAlign: 'center',
                textShadowColor: 'rgba(0,0,0,0.8)',
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 2,
              }}>
                Position yourself in the camera preview
              </Text>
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
            backgroundColor: 'rgba(0,0,0,0.3)'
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

        {canShowRecordingViews && frontDevice && visionCameraPermission && cameraFormat && (
          <>
            <TouchableOpacity
              onPress={() => setShowViewModeDropdown(!showViewModeDropdown)}
              style={{
                position: 'absolute',
                top: 60,
                right: 20,
                minWidth: 150,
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

            {showViewModeDropdown && (
              <>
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
                  {[
                    { mode: 'side-by-side', label: 'Side-by-Side', icon: 'view-column' },
                    { mode: 'pip', label: 'Picture-in-Picture', icon: 'picture-in-picture' },
                    { mode: 'pip-reverse', label: 'Reverse PIP', icon: 'flip-camera-ios' },
                  ].map(({ mode, label, icon }) => (
                    <TouchableOpacity
                      key={mode}
                      onPress={() => {
                        if (!isSwitchingViewMode && viewMode !== mode) {
                          setShowViewModeDropdown(false)
                          setTimeout(() => setViewMode(mode as typeof viewMode), 50)
                        } else if (viewMode === mode) {
                          setShowViewModeDropdown(false)
                        }
                      }}
                      disabled={isSwitchingViewMode}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingHorizontal: 16,
                        paddingVertical: 12,
                        backgroundColor: viewMode === mode ? 'rgba(255,255,255,0.1)' : 'transparent',
                        opacity: isSwitchingViewMode ? 0.5 : 1,
                      }}
                    >
                      <MaterialIcons
                        name={icon as any}
                        size={20}
                        color={viewMode === mode ? theme.colors.tint : 'rgba(255,255,255,0.7)'}
                      />
                      <Text
                        style={{
                          color: viewMode === mode ? 'white' : 'rgba(255,255,255,0.7)',
                          fontSize: 14,
                          fontWeight: viewMode === mode ? '600' : '400',
                          marginLeft: 12,
                        }}
                      >
                        {label}
                      </Text>
                      {viewMode === mode && (
                        <MaterialIcons
                          name="check"
                          size={20}
                          color={theme.colors.tint}
                          style={{ marginLeft: 'auto' }}
                        />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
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
              </>
            )}
          </>
        )}
      </View>
    </Modal>
  )
}

// Review Drawer Component - Shows reference and recorded video side by side
function ReviewDrawer({
  videoUrl,
  recordedVideoUri,
  recordedDuration,
  practiceMode,
  onClose,
  onRetake,
  onSave,
  theme
}: {
  videoUrl: string
  recordedVideoUri: string
  recordedDuration: number
  practiceMode?: any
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
      
      // Step 2: Upload via temp video API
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

  // Export process function - Upload, stitch, and save to gallery
  const handleExportProcess = useCallback(async (userVideoOnly: boolean) => {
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
      
      const stitchResult = await stitchVideos(
        {
          url: videoUrl,
          start_time: startTime,
          end_time: endTime,
          speed: speed
        },
        uploadResponse.file_url,
        300000, // 5 minutes timeout
        userVideoOnly, // Pass the export option
        false,
        undefined,
        {
          onStatusChange: (job) => {
            setExportProgress((current) => Math.max(current, 60 + Math.round(getAsyncJobProgress(job.status) * 0.3)))
            setExportStep(getAsyncJobStatusText(job.status, {
              queued: 'Queued for stitch processing...',
              processing: 'Stitching videos in background...',
              completed: 'Stitch complete',
              failed: 'Stitch failed',
            }))
          },
        },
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

        {/* Frame Scores Graph - Shows above slider when available */}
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
              
              {/* My Video Option */}
              <TouchableOpacity
                onPress={() => handleExportProcess(true)}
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
                onPress={() => handleExportProcess(false)}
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

        {/* Info Strip - Shows Duration / Loading / Score */}
        <View style={{
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          padding: 12,
          borderRadius: 12,
          marginBottom: 20,
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.1)',
        }}>
          {/* Default: Duration Info */}
          {!isScoring && !score && !scoringError && (
            <Text style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: 12, textAlign: 'center' }}>
              ⏱️ Duration: {Math.floor(recordedDuration)}s
              {practiceMode?.isActive && ` • ${practiceMode.playbackSpeed}x speed`}
            </Text>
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
        <View style={{ flex:1,flexDirection: 'row', gap: 8 }}>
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
              flex:1,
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
              flex:1,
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

          {/* <TouchableOpacity
            onPress={handleGetScore}
            disabled={isScoring}
            style={{
              flex: 1,
              paddingVertical: 16,
              borderRadius: 12,
              backgroundColor: isScoring ? theme.colors.palette.neutral400 : theme.colors.tint,
              alignItems: 'center',
              opacity: isScoring ? 0.7 : 1,
            }}
          >
            {isScoring ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color="white" />
                <Text style={{ color: 'white', fontWeight: '600', fontSize: 13 }}>
                  Analyzing...
                </Text>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <MaterialIcons name="emoji-events" size={18} color="white" />
                <Text style={{ color: 'white', fontWeight: '600', fontSize: 13 }}>
                  Get Score
                </Text>
              </View>
            )}
          </TouchableOpacity> */}
        </View>
        </View>
      </View>
    </View>
  )
}
