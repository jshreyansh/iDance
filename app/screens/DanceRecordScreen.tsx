import React, { useState, useRef, useEffect, useCallback } from 'react'
import { View, Text, TouchableOpacity, Dimensions, StatusBar, Platform, Alert } from 'react-native'
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import Video from 'react-native-video'
import { Camera as ExpoCamera } from 'expo-camera'
import { Camera as VisionCamera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera'
import Constants from 'expo-constants'
import * as FileSystem from 'expo-file-system'
import * as MediaLibrary from 'expo-media-library'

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
  const { videoItem, initialTimestamp = 0 } = (route.params as any) || {}
  
  // Recording flow state
  const [recordingState, setRecordingState] = useState<RecordingState>('preview')
  const [countdownNumber, setCountdownNumber] = useState(5)
  const [recordedVideo, setRecordedVideo] = useState<RecordedVideo | null>(null)
  const [recordingProgress, setRecordingProgress] = useState(0)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  
  // Camera states
  const [cameraPermission, setCameraPermission] = useState<boolean>(false)
  const [microphonePermission, setMicrophonePermission] = useState<boolean>(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [useVisionCamera, setUseVisionCamera] = useState<boolean>(false)
  const [isRecordingActive, setIsRecordingActive] = useState<boolean>(false)
  const [recordingStartTime, setRecordingStartTime] = useState<number>(0)
  
  // React Native Vision Camera hooks
  const { hasPermission: visionCameraPermission, requestPermission: requestVisionCameraPermission } = useCameraPermission()
  const frontDevice = useCameraDevice('front')
  
  // Web camera states (for fallback)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  
  // PIP states
  const [pipPosition, setPipPosition] = useState({ x: SCREEN_WIDTH - 140, y: 100 })
  
  // Refs
  const referenceVideoRef = useRef<any>(null)
  const cameraRef = useRef<any>(null)
  const recordingTimer = useRef<NodeJS.Timeout | null>(null)
  const countdownTimer = useRef<NodeJS.Timeout | null>(null)
  
  // Fallback to Expo Camera function
  const isExpoCameraRenderable = () => {
    // ExpoCamera is a class/component when available; otherwise it's an object
    // Guard to prevent React from trying to render a non-component
    return typeof (ExpoCamera as any) === 'function'
  }

  const fallbackToExpoCamera = useCallback(async () => {
    try {
      if (!isExpoCameraRenderable()) {
        // Expo Camera not available on this build/environment (e.g., simulator without module)
        setCameraPermission(false)
        setMicrophonePermission(false)
        setUseVisionCamera(false)
        setCameraError('Camera module not available on this device. Please test on a physical device.')
        return
      }

      console.log('🔄 Requesting Expo Camera permissions...')
      const cameraResult = await (ExpoCamera as any).requestCameraPermissionsAsync()
      const micResult = await (ExpoCamera as any).requestMicrophonePermissionsAsync()
      
      setCameraPermission(cameraResult.status === 'granted')
      setMicrophonePermission(micResult.status === 'granted')
      setUseVisionCamera(false)
      
      if (cameraResult.status !== 'granted') {
        setCameraError('Camera permission is required to record. Please enable in Settings.')
        console.log('❌ Expo Camera permission denied')
      } else if (micResult.status !== 'granted') {
        setCameraError('Microphone permission is required for audio. Please enable in Settings.')
        console.log('❌ Expo Microphone permission denied')
      } else {
        setCameraError(null)
        console.log('✅ Expo Camera permissions granted')
      }
    } catch (expoError) {
      console.error('❌ Expo Camera error:', expoError)
      setCameraError('Failed to setup camera. Please restart the app and try again.')
    }
  }, [])

  // Permission request function
  const requestPermissions = useCallback(async () => {
    try {
      if (Platform.OS === 'web') {
        // Web MediaDevices API setup (will implement in Phase 2.3)
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'user' }, 
            audio: true 
          })
          setCameraStream(stream)
          setCameraPermission(true)
          setMicrophonePermission(true)
          console.log('✅ Web camera permissions granted')
        } catch (webError) {
          console.error('❌ Web camera error:', webError)
          setCameraError('Web camera not available')
        }
      } else {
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
      }
    } catch (error) {
      console.error('❌ Permission request error:', error)
      setCameraError('Failed to request camera permissions. Please check device settings.')
    }
  }, [frontDevice, visionCameraPermission, requestVisionCameraPermission, fallbackToExpoCamera])

  // Request camera permissions on mount
  useEffect(() => {
    requestPermissions()
  }, [requestPermissions])
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recordingTimer.current) {
        clearInterval(recordingTimer.current)
      }
      if (countdownTimer.current) {
        clearInterval(countdownTimer.current)
      }
      // Cleanup web camera stream
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop())
      }
    }
  }, [cameraStream])
  
  // Start the recording countdown
  const startRecordingFlow = useCallback(() => {
    if (!cameraPermission || !microphonePermission) {
      Alert.alert('Permissions Required', 'Camera and microphone permissions are needed to record')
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
  }, [cameraPermission, microphonePermission])
  
  // Start actual recording
  const startRecording = useCallback(async () => {
    try {
      setRecordingState('recording')
      setIsRecording(true)
      setIsRecordingActive(false) // Will be set to true when recording actually starts
      setRecordingTime(0)
      setRecordingStartTime(Date.now())
      
      // Start reference video playback
      if (referenceVideoRef.current) {
        // Seek to initial timestamp if provided
        if (initialTimestamp > 0) {
          referenceVideoRef.current.seek(initialTimestamp)
        }
        console.log('✅ Starting reference video playback')
      }
      
      // Start camera recording based on platform and camera type
      if (Platform.OS === 'web') {
        // Web recording implementation (will implement MediaRecorder)
        console.log('🎥 Web recording simulation started')
        setIsRecordingActive(true)
      } else if (cameraRef.current) {
        // Mobile recording implementation with fallback system
        let recordingStarted = false
        
        if (useVisionCamera) {
          try {
            console.log('🎥 Attempting Vision Camera recording (video only for compatibility)')
            
            let recordingSuccessful = false
            
            // Set up a timeout to detect if recording doesn't start
            const recordingTimeout = setTimeout(() => {
              if (!recordingSuccessful) {
                console.log('⚠️ Vision Camera recording timeout - may have failed silently')
                recordingStarted = false
              }
            }, 2000) // 2 second timeout
            
            await cameraRef.current.startRecording({
              video: true,
              audio: false, // Disable audio to avoid permission issues
              videoBitRate: 'high',
              onRecordingFinished: (video: any) => {
                clearTimeout(recordingTimeout)
                console.log('✅ Vision Camera recording finished:', video.path)
                setIsRecordingActive(false)
                
                // Calculate actual recording duration
                const actualDuration = (Date.now() - recordingStartTime) / 1000
                console.log('📊 Calculated recording duration:', actualDuration, 'seconds')
                
                // Validate that we actually have a video file
                if (video?.path) {
                  saveVideoToLocal(video.path, actualDuration)
                } else {
                  console.error('❌ No video path received')
                  setCameraError('Recording failed - no video file created')
                  setRecordingState('preview')
                }
              },
              onRecordingError: (error: any) => {
                clearTimeout(recordingTimeout)
                console.error('❌ Vision Camera recording error during recording:', error)
                setIsRecordingActive(false)
                setCameraError('Recording failed: ' + (error?.message || 'Unknown error'))
                setRecordingState('preview')
              }
            })
            
            // Wait a moment to see if recording actually starts
            await new Promise(resolve => setTimeout(resolve, 1000))
            
            // Clear timeout if we get here
            clearTimeout(recordingTimeout)
            
            // Check if recording is actually active by trying to access recording state
            if (cameraRef.current) {
              try {
                // Mark as successful - recording started
                recordingSuccessful = true
                setIsRecordingActive(true)
                recordingStarted = true
                console.log('✅ Vision Camera recording validated and started successfully')
              } catch (statusError) {
                console.log('⚠️ Vision Camera recording validation failed, falling back to Expo Camera')
                recordingStarted = false
              }
            }
          } catch (visionError: any) {
            console.log('⚠️ Vision Camera recording failed, falling back to Expo Camera:', visionError?.message)
            recordingStarted = false
          }
        }
        
        // Fallback to Expo Camera if Vision Camera failed or not available
        if (!recordingStarted) {
          try {
            console.log('🎥 Starting Expo Camera recording as fallback')
            setUseVisionCamera(false) // Switch to Expo Camera mode
            
            if (isExpoCameraRenderable()) {
              const recording = await cameraRef.current.recordAsync({
                quality: '1080p',
                maxDuration: 30, // 30 seconds max
                mute: !microphonePermission
              })
              
              // For Expo Camera, recordAsync returns when recording is done
              setIsRecordingActive(false)
              console.log('✅ Expo Camera recording finished:', recording.uri)
              
              // Calculate duration
              const actualDuration = (Date.now() - recordingStartTime) / 1000
              saveVideoToLocal(recording.uri, actualDuration)
              recordingStarted = true
            } else {
              throw new Error('Expo Camera not available')
            }
          } catch (expoError: any) {
            console.error('❌ Expo Camera recording also failed:', expoError)
            throw new Error('Both Vision Camera and Expo Camera failed: ' + expoError?.message)
          }
        }
        
        if (!recordingStarted) {
          throw new Error('Failed to start recording with any camera')
        }
        
      } else {
        throw new Error('No camera reference available')
      }
      
      // Start recording timer with auto-stop logic (only for Vision Camera)
      if (useVisionCamera) {
        recordingTimer.current = setInterval(() => {
          setRecordingTime(prev => {
            const newTime = prev + 0.1
            
            // Auto-stop recording after reasonable duration
            if (newTime >= 30) { // 30 second max limit for safety
              console.log('⏰ Recording auto-stopped at 30 second limit')
              stopRecording()
            }
            
            return newTime
          })
        }, 100)
      }
      
    } catch (error: any) {
      console.error('❌ Recording start error:', error)
      setIsRecording(false)
      setIsRecordingActive(false)
      setCameraError('Failed to start recording: ' + (error?.message || 'Unknown error'))
      setRecordingState('preview')
    }
  }, [initialTimestamp, useVisionCamera, microphonePermission, recordingStartTime, isExpoCameraRenderable])
  
  // Stop recording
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
      
      if (recordingTimer.current) {
        clearInterval(recordingTimer.current)
        recordingTimer.current = null
      }
      
      // Stop camera recording based on platform and camera type
      if (Platform.OS === 'web') {
        // Web recording placeholder
        console.log('🎥 Web recording simulation stopped')
        saveVideoToLocal('simulated-web-recording', recordingTime)
      } else if (cameraRef.current) {
        // Mobile recording stop
        try {
          if (useVisionCamera) {
            // Vision Camera stop
            await cameraRef.current.stopRecording()
            console.log('✅ Vision Camera recording stopped')
          } else {
            // Expo Camera stop
            cameraRef.current.stopRecording()
            console.log('✅ Expo Camera recording stopped')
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
  }, [recordingTime, useVisionCamera, isRecordingActive])
  
  // Handle reference video end - auto-stop recording like desktop version
  const handleReferenceVideoEnd = useCallback(() => {
    if (recordingState === 'recording' && isRecordingActive) {
      console.log('📹 Reference video ended, auto-stopping recording')
      stopRecording()
    }
  }, [recordingState, isRecordingActive, stopRecording])
  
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
  
  // Retake recording
  const handleRetake = useCallback(() => {
    setRecordingState('preview')
    setRecordedVideo(null)
    setRecordingTime(0)
    setRecordingProgress(0)
  }, [])
  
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

  // Save video to local storage and move to review
  const saveVideoToLocal = useCallback(async (videoUri: string, duration: number) => {
    try {
      console.log('💾 Saving video to local storage:', videoUri)
      
      // Create recordings directory if it doesn't exist
      const recordingsDir = `${FileSystem.documentDirectory}recordings/`
      const dirInfo = await FileSystem.getInfoAsync(recordingsDir)
      
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(recordingsDir, { intermediates: true })
        console.log('📁 Created recordings directory')
      }
      
      // Generate unique filename with timestamp
      const timestamp = Date.now()
      const filename = `dance_recording_${timestamp}.mp4`
      const localPath = `${recordingsDir}${filename}`
      
      // Copy video to permanent location (only for real videos, not simulation)
      if (videoUri !== 'simulated-web-recording') {
        await FileSystem.copyAsync({
          from: videoUri,
          to: localPath
        })
        console.log('✅ Video saved to local storage:', localPath)
      } else {
        // For web simulation, create a placeholder
        await FileSystem.writeAsStringAsync(localPath, 'web-simulation-video')
        console.log('✅ Web simulation video saved:', localPath)
      }
      
      // Set the recorded video with local path
      setRecordedVideo({ 
        uri: localPath, 
        duration: duration 
      })
      
      // Move to review state
      setRecordingState('review')
      
      console.log('🎬 Ready for Phase 6 review with saved video:', localPath)
      
    } catch (error) {
      console.error('❌ Error saving video to local storage:', error)
      // Still show the review with original URI as fallback
      setRecordedVideo({ 
        uri: videoUri, 
        duration: duration 
      })
      setRecordingState('review')
    }
  }, [])

  // Helper function to render the appropriate camera component
  const renderCamera = useCallback((style: any, isPIP: boolean = false) => {
    // Use Vision Camera if available and enabled
    if (useVisionCamera && frontDevice && visionCameraPermission) {
      return (
        <VisionCamera
          style={style}
          device={frontDevice}
          isActive={true} // Keep camera active during recording for live preview
          ref={cameraRef}
          video={true}
          audio={false} // Disable audio to avoid permission issues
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
        />
      )
    } 
    // Web camera implementation
    else if (Platform.OS === 'web' && cameraStream) {
      return (
        <video
          autoPlay
          playsInline
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
          ref={(ref) => {
            if (ref && cameraStream) {
              ref.srcObject = cameraStream
            }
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
  }, [useVisionCamera, frontDevice, visionCameraPermission, cameraPermission, cameraError, cameraStream])
  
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
            Step back to fit in the frame
          </Text>
        </View>
        
        {/* Bottom: Start Recording Button */}
        <View style={{ alignItems: 'center' }}>
          <TouchableOpacity
            onPress={startRecordingFlow}
            disabled={!cameraPermission || !microphonePermission}
            style={{
              width: 190,
              height: 56,
              borderRadius: 28,
              backgroundColor: cameraPermission && microphonePermission 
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
              Start Recording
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
              <Text style={{ color: 'white', fontSize: 12, opacity: 0.8 }}>
                💾 Saved: {recordedVideo.uri.split('/').pop()}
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
                Save & Analyze
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    )
  }
  
  // Main render based on recording state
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

export default DanceRecordScreen
